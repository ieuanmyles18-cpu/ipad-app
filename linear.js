/* Mechanical › Machine elements › Linear motion & servos: sizing a ballscrew, leadscrew or belt axis (forces, motor speed,
   torque through a trapezoidal or triangular move, RMS torque, inertia ratio, screw critical speed and self-locking), and
   linear guide carriage life from the load and its offset. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox } = U;
const { C, T, ln, arrow, dimL, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow, shade, lead } = window.CMS.fk;
const MO = window.CMS.mo, ii = (...a) => U.ii(...a);
const $ = s => document.querySelector(s);
const g = 9.81;

U.infoDefs({
  lmmotor: { t: 'Servo or stepper motor', d: 'Provides torque at speed. A servo runs closed-loop with an encoder; a stepper moves in fixed steps and can lose position if overloaded.', use: 'Size for the peak torque during acceleration and the RMS torque over the whole cycle (servos heat up with RMS torque).' },
  lmscrew: { t: 'Screw or belt transmission', d: 'Turns motor rotation into travel: one lead (mm per turn) per revolution, or the pulley circumference for a belt.', use: 'A fine lead gives force and resolution but needs high motor speed; a coarse lead or belt gives speed.' },
  lmnut: { t: 'Nut and carriage', d: 'The ball nut or plastic or bronze nut carries the load along the screw; the carriage rides on linear guides.', use: 'Ball nuts run at about 90% efficiency and back-drive; sliding nuts are 30–60% and can be self-locking.' },
  lmcrit: { t: 'Critical speed', d: 'The speed at which a long slender screw whips (resonates) between its bearings: n = f · dr ÷ L² × 10⁷ rpm (dr root diameter and L in mm).', use: 'Keep under 80% of it. Fixed bearings at both ends raise it 2.3 times over simple supports; a larger screw or a rotating nut helps.' },
  lmratio: { t: 'Inertia ratio', d: 'Load inertia seen at the motor shaft divided by the motor rotor inertia.', use: 'Below about 10 : 1 for a servo (3–5 : 1 for a stiff, fast axis). A high ratio makes the loop slow or unstable; a gearbox divides the load inertia by the ratio squared.' },
  lmrms: { t: 'RMS torque', d: 'The root-mean-square of the torque over the whole cycle, including the dwell.', use: 'Must be below the motor\'s continuous (stall) torque, with margin for temperature.' },
  lmrail: { t: 'Linear guide rail', d: 'A hardened rail with recirculating ball or roller carriages.', use: 'Life follows the cube of C/P for balls (10/3 power for rollers): halving the load gives eight times the life.' },
  lmcar: { t: 'Carriage load', d: 'Each carriage shares the weight and any force, and an offset load adds a moment that loads one end more.', use: 'Spread the carriages wider, or centre the load, to even out the most loaded carriage.' },
});

// ---------- axis ----------
const APRE = {
  ball: { name: 'Ballscrew axis', drive: 'ball', m: 40, orient: 'h', mu: 0.01, Fx: 0, s: 300, t: 0.6, dwell: 0.4, prof: 'trap', lead: 16, d: 16, L: 600, fix: 'fs', mu_s: 0.15, r: 20, Jm: 0.9 },
  lead: { name: 'Leadscrew, vertical (can it hold?)', drive: 'lead', m: 15, orient: 'v', mu: 0.01, Fx: 0, s: 150, t: 3, dwell: 2, prof: 'trap', lead: 4, d: 12, L: 400, fix: 'fs', mu_s: 0.15, r: 20, Jm: 0.5 },
  belt: { name: 'Belt-driven axis', drive: 'belt', m: 8, orient: 'h', mu: 0.01, Fx: 0, s: 800, t: 0.8, dwell: 0.3, prof: 'trap', lead: 10, d: 16, L: 1200, fix: 'fs', mu_s: 0.15, r: 15.3, Jm: 0.9 },
};
const FIX = { ff: ['Fixed – fixed', 21.9], fs: ['Fixed – simple', 15.1], ss: ['Simple – simple', 9.7], fr: ['Fixed – free', 3.4] };
function axisCalc(s) {
  const hz = s.orient === 'h', W = s.m * g, Ff = s.mu * W * (hz ? 1 : 0), Fg = hz ? 0 : W, F = Ff + Fg + (+s.Fx);
  const tri = s.prof === 'tri', S = s.s / 1000, v = (tri ? 2 : 1.5) * S / s.t, a = (tri ? 4 : 4.5) * S / s.t ** 2, ta = tri ? s.t / 2 : s.t / 3, tc = tri ? 0 : s.t / 3;
  let reff, eta, lockBy = 0, Js = 0, Jp = 0, self = false, lam = 0, phi = 0;
  if (s.drive === 'belt') { reff = s.r / 1000; eta = 0.95; Jp = 2 * Math.PI * 2700 * 0.02 * reff ** 4 / 2; }
  else {
    reff = s.lead / 1000 / (2 * Math.PI); Js = Math.PI * 7850 * (s.L / 1000) * (s.d / 1000) ** 4 / 32;
    if (s.drive === 'ball') eta = 0.9;
    else { lam = Math.atan(s.lead / (Math.PI * s.d * 0.9)); phi = Math.atan(s.mu_s / Math.cos(15 * Math.PI / 180)); eta = Math.tan(lam) / Math.tan(lam + phi); self = phi > lam; }
  }
  const JL = s.m * reff ** 2, Jm = s.Jm * 1e-4, alpha = a / reff, Ta = (Jm + Js + Jp + JL / eta) * alpha, TF = F * reff / eta;
  // holding: a ballscrew or belt must be held by the motor (or a brake); a self-locking leadscrew holds itself
  const back = s.drive === 'lead' ? Fg * reff * (Math.tan(lam - phi) / Math.tan(lam) || 0) : Fg * reff * eta;
  const Th = self ? 0 : Math.max(0, back);
  const seg = [[ta, TF + Ta], [tc, TF], [ta, TF - Ta], [+s.dwell, Th]], tot = seg.reduce((x, [t]) => x + t, 0), Trms = Math.sqrt(seg.reduce((x, [t, T]) => x + T * T * t, 0) / tot), Tpk = Math.max(...seg.map(([, T]) => Math.abs(T)));
  const rpm = v / reff * 60 / (2 * Math.PI), ratio = (Js + Jp + JL) / Jm;
  const ncr = s.drive === 'belt' ? Infinity : FIX[s.fix][1] * s.d * 0.85 / s.L ** 2 * 1e7, dn = s.drive === 'ball' ? s.d * rpm : 0;
  return { F, Ff, Fg, v, a, ta, tc, eta, reff, Js, Jp, JL, Jm, Ta, TF, Th, seg, tot, Trms, Tpk, rpm, ratio, ncr, dn, self, lam, phi };
}
// a carriage block on a profile rail, side view, with its balls (or rollers) recirculating in a loop
function railBlock(x, y, w, h, o = {}) {
  const [gd, gu] = shade('#5b6f8c', '#34445a', 0, y, 0, y + h), loop = `M${x + 6} ${y + h - 4} L${x + w - 6} ${y + h - 4} A4 4 0 0 0 ${x + w - 6} ${y + h - 12} L${x + 6} ${y + h - 12} A4 4 0 0 0 ${x + 6} ${y + h - 4} Z`;
  return [gd, rect(x, y, w, h, gu, { s: '#9aa6b8', sw: 1, rx: 2 }), rect(x - 3, y + 2, 3, h - 4, '#c0392b', { op: 0.8 }), rect(x + w, y + 2, 3, h - 4, '#c0392b', { op: 0.8 }), path(loop, { c: '#1d232c', w: 4 }),
    ...MO.dots(loop, { n: o.roller ? 5 : 7, dur: o.dur ?? 3, r: o.roller ? 1.6 : 1.8, c: '#e6edf5', op: 0.95 })];
}
function axisSvg(s, c) {
  const vert = s.orient === 'v', belt = s.drive === 'belt', still = MO.still();
  const k = [title(16, 18, belt ? 'Belt axis, side view: motor, pulleys, belt and carriage' : `${s.drive === 'ball' ? 'Ballscrew' : 'Leadscrew'} axis, side view${vert ? ' (vertical axis drawn on its side)' : ''}`)];
  const ys = 132, xa = 108, xb = 396, cx = (xa + xb) / 2, [gd, gu] = shade('#a3afbf', '#5d6878', 0, 98, 0, 110), [md, mu] = shade('#56657c', '#2f3846', 0, 110, 0, 154);
  // base extrusion with T-slots, profile rail with its bolts
  k.push(gd, md, rect(14, 158, 416, 14, '#3a4556', { s: '#8d99ab', sw: 1 }));
  for (let x = 40; x < 420; x += 60) k.push(rect(x, 163, 18, 4, '#1d232c'));
  k.push(rect(96, 148, 312, 10, '#8f9bad', { s: '#c3ccd8', sw: 0.8 }));
  for (let x = 116; x < 400; x += 30) k.push(sv('circle', { cx: x, cy: 153, r: 2, fill: '#3a4556' }));
  k.push(T(100, 156, 'rail', { a: 'start', s: 8, c: '#1d232c' }));
  // motor: finned body, flange, connector and cable
  k.push(rect(14, 112, 44, 40, mu, { s: '#9aa6b8', sw: 1, rx: 3 }), ...[0, 1, 2, 3, 4].map(i => ln(20 + i * 8, 114, 20 + i * 8, 150, { c: '#1d232c', w: 1.2 })), rect(58, 108, 7, 48, '#7e8a9c'), rect(22, 102, 14, 10, '#3a4556', { s: '#8d99ab', sw: 0.8 }), path('M29 102 Q29 90 14 88', { c: '#2a2f36', w: 3 }));
  if (belt) {
    const r = 16, p1 = 96, p2 = 404, yp = 122, tooth = (px) => Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return sv('circle', { cx: px + (r + 1) * Math.cos(a), cy: yp + (r + 1) * Math.sin(a), r: 1.6, fill: '#7e8a9c' }); });
    k.push(ln(65, yp, p1, yp, { c: '#9aa6b8', w: 4 }), rect(p2 - 12, yp + 4, 24, 34, '#3a4556', { s: '#8d99ab', sw: 1 }), rect(p1 - 12, yp + 4, 24, 34, '#3a4556', { s: '#8d99ab', sw: 1 }));
    const bp = `M${p1} ${yp - r - 2} L${p2} ${yp - r - 2} A${r + 2} ${r + 2} 0 0 1 ${p2} ${yp + r + 2} L${p1} ${yp + r + 2} A${r + 2} ${r + 2} 0 0 1 ${p1} ${yp - r - 2}`;
    k.push(path(bp, { c: '#1f2329', w: 4 }), ...MO.dash(bp, { c: '#9aa4b2', speed: 60, w: 2, da: '2 4' }));
    for (const px of [p1, p2]) k.push(MO.spin(sv('g', {}, sv('circle', { cx: px, cy: yp, r, fill: '#56657c', stroke: '#aab6c6', 'stroke-width': 1.2 }), ...tooth(px), ln(px - r + 3, yp, px + r - 3, yp, { c: '#2a313c', w: 2 }), sv('circle', { cx: px, cy: yp, r: 3, fill: '#2a313c' })), px, yp, 1.6));
    k.push(...lead(p1, yp + r, 80, 196, `pulley Ø${fmt(2 * s.r, 1)}`, { a: 'start' }), ...lead(250, yp - r - 2, 250, 64, 'toothed belt', { a: 'middle' }));
  } else {
    // coupling, bearing blocks, screw with its thread
    k.push(ln(65, ys, xa, ys, { c: '#aab6c6', w: 5 }), path(`M68 ${ys - 9} ${[0, 1, 2, 3, 4, 5].map(i => `L${70 + i * 2.6} ${ys + (i % 2 ? -9 : 9)}`).join(' ')} L84 ${ys - 9}`, { c: '#c3ccd8', w: 1.4 }), rect(66, ys - 10, 20, 20, 'none', { s: '#8d99ab', sw: 0.8, rx: 3 }));
    for (const [x, fx] of [[84, s.fix[0]], [396, s.fix[1]]]) { k.push(rect(x, 112, 24, 46, mu, { s: '#9aa6b8', sw: 1, rx: 2 }), sv('circle', { cx: x + 12, cy: ys, r: 7, fill: '#1d232c', stroke: '#aab6c6' })); if (fx !== 'u') for (let i = 0; i < 6; i++) k.push(sv('circle', { cx: x + 12 + 5 * Math.cos(i * 1.05), cy: ys + 5 * Math.sin(i * 1.05), r: 1.4, fill: '#e6edf5' })); }
    k.push(rect(xa, ys - 5, xb - xa, 10, '#77849a', { s: '#aab6c6', sw: 0.6 }));
    for (let x = xa + 2; x < xb - 4; x += s.drive === 'ball' ? 6 : 4) k.push(ln(x, ys - 5, x + 4, ys + 5, { c: '#3a4556', w: 1.4 }));
    k.push(...MO.dash(`M${xa} ${ys - 3} L${xb} ${ys - 3}`, { c: '#e6edf5', speed: 30 + c.rpm / 30, w: 1.2, da: '2 6', op: 0.6 }));
    k.push(...lead(76, ys - 10, 76, 92, 'coupling', { a: 'middle' }), ...lead(96, 112, 118, 78, s.fix[0] === 'f' ? 'fixed bearing' : 'simple bearing'), ...lead(408, 112, 408, 80, s.fix[1] === 'f' ? 'fixed' : s.fix[1] === 's' ? 'support bearing' : 'free end', { a: 'middle' }));
  }
  // carriage: table on two blocks, the nut (or belt clamp) under it, the load on top; moves through the stroke
  const nut = belt ? [rect(-10, -24, 20, 12, '#7e8a9c', { s: '#aab6c6', sw: 0.8 })] : [rect(-8, -22, 16, 12, '#7e8a9c'), rect(-16, -10, 32, 20, '#c9a64a', { s: '#ffe08a', sw: 0.8, rx: 3 }), rect(-20, -14, 5, 28, '#b89640'), s.drive === 'ball' ? path('M-12 -10 Q0 -20 12 -10', { c: '#ffe08a', w: 2 }) : null];
  const car = sv('g', {}, rect(cx - 62, 98, 124, 12, gu, { s: '#c3ccd8', sw: 0.8, rx: 2 }), ...railBlock(cx - 58, 112, 36, 36), ...railBlock(cx + 22, 112, 36, 36), sv('g', { transform: `translate(${cx} ${ys})` }, ...nut),
    rect(cx - 28, 66, 56, 32, '#b8862b', { s: C.AMBER, rx: 2, op: 0.9 }), T(cx, 86, `${s.m} kg`, { s: 10.5, c: C.INK, w: 600 }));
  k.push(MO.sway(car, Math.min(110, s.s / 4), 0, s.t * 2 + s.dwell * 2));
  if (vert) k.push(...arrow(cx + 80, 55, cx + 112, 55, C.RED, 1.8), T(cx + 74, 58, 'weight acts along the axis', { a: 'end', s: 9.5, c: C.RED }));
  k.push(T(36, 190, 'motor', { s: 9.5, c: C.INK }), ...dimL(xa, 182, xb, 182), T(cx, 197, belt ? `stroke ${s.s} mm` : `L ${s.L} mm · lead ${s.lead} · Ø${s.d}`, { s: 10, c: C.INK }));
  k.push(...results(452, 44, [['peak torque', `${fmt(c.Tpk, 2)} N·m`], ['RMS torque', `${fmt(c.Trms, 2)} N·m`], ['motor speed', `${fmt(c.rpm, 0)} rpm`, !belt && c.rpm > 0.8 * c.ncr ? C.RED : C.INK], ['inertia ratio', `${fmt(c.ratio, 1)} : 1`, c.ratio <= 10 ? C.GREEN : C.AMBER]], 15));
  k.push(ii(50, 98, 'lmmotor'), ii(140, 120, 'lmscrew'), ii(cx + 76, 100, 'lmnut'), ii(574, 158, 'lmratio'));
  if (!belt) k.push(ii(372, 112, 'lmcrit'));
  return mk(600, 204, 'Linear axis drive', k);
}
function axisCard() {
  const st = state('mech.linax', Object.assign({ preset: 'ball' }, APRE.ball));
  const I = { drive: sel(st.drive, [['ball', 'Ballscrew'], ['lead', 'Leadscrew (sliding nut)'], ['belt', 'Toothed belt']]), m: num(st.m, { min: 0 }), orient: sel(st.orient, [['h', 'Horizontal'], ['v', 'Vertical, lifting']]), mu: num(st.mu, { min: 0, step: 0.005 }), Fx: num(st.Fx),
    s: num(st.s, { min: 0.1 }), t: num(st.t, { min: 0.01, step: 0.05 }), dwell: num(st.dwell, { min: 0, step: 0.1 }), prof: sel(st.prof, [['trap', 'Trapezoid (⅓ accelerate, ⅓ cruise, ⅓ brake)'], ['tri', 'Triangle (accelerate then brake)']]),
    lead: num(st.lead, { min: 0.1 }), d: num(st.d, { min: 2 }), L: num(st.L, { min: 10 }), fix: sel(st.fix, Object.entries(FIX).map(([k, f]) => [k, f[0]])), mu_s: num(st.mu_s, { min: 0.01, step: 0.01 }), r: num(st.r, { min: 1 }), Jm: num(st.Jm, { min: 0.001 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = axisCalc(st), screw = st.drive !== 'belt';
    ctl.replaceChildren(controls(field('Drive', I.drive), field('Moving mass (kg)', I.m), field('Axis', I.orient), field('Guide friction μ', I.mu, '0.005–0.01 rolling rails'), field('Process force (N)', I.Fx, 'cutting, pressing'),
      field('Move distance (mm)', I.s), field('Move time (s)', I.t), field('Dwell after the move (s)', I.dwell), field('Move profile', I.prof),
      screw ? field('Lead (mm per turn)', I.lead) : field('Pulley pitch radius (mm)', I.r), screw ? field('Screw diameter (mm)', I.d) : null, screw ? field('Length between bearings (mm)', I.L) : null, screw ? field('End bearings', I.fix) : null,
      st.drive === 'lead' ? field('Nut friction μ', I.mu_s, 'bronze 0.15, plastic 0.1') : null, field('Motor rotor inertia (kg·cm²)', I.Jm, 'from the motor data sheet')));
    out.replaceChildren(tiles(tile('Peak torque', fmt(c.Tpk, 2), 'N·m', 'accelerating'), tile('RMS torque', fmt(c.Trms, 2), 'N·m', 'over move and dwell: continuous rating'), tile('Motor speed', fmt(c.rpm, 0), 'rpm', `top speed ${fmt(c.v * 1000, 0)} mm/s`),
      tile('Acceleration', fmt(c.a, 2), 'm/s²', `${fmt(c.a / g, 2)} g`), tile('Inertia ratio', `${fmt(c.ratio, 1)} : 1`, '', 'load ÷ motor rotor'), tile('Efficiency', fmt(c.eta * 100, 0), '%', st.drive === 'lead' ? (c.self ? 'self-locking' : 'back-drives') : st.drive === 'ball' ? 'ballscrew' : 'belt'),
      screw ? tile('Critical speed', fmt(c.ncr, 0), 'rpm', `keep under 80%: ${fmt(0.8 * c.ncr, 0)}`) : null, st.drive === 'ball' ? tile('d·n', fmt(c.dn, 0), '', 'typical limit 70 000') : null),
      screw && c.rpm > 0.8 * c.ncr ? verdict('Over 80% of the critical speed: the screw will whip. Use a coarser lead, a larger diameter, fixed bearings both ends, or a belt.', 'bad') : null,
      st.drive === 'ball' && c.dn > 70000 ? verdict('d·n over 70 000: beyond most ballscrews\' ball recirculation limit. Check the catalogue.', 'warn') : null,
      c.ratio > 10 ? verdict(`Inertia ratio ${fmt(c.ratio, 0)} : 1: pick a motor with more rotor inertia, or add a gearbox (the load inertia falls with the ratio squared).`, 'warn') : null,
      st.orient === 'v' && st.drive !== 'lead' ? note(`Vertical ballscrews and belts back-drive: the motor must hold ${fmt(c.Th, 2)} N·m while stopped, and a brake is needed for power loss.`) : null,
      st.drive === 'lead' && st.orient === 'v' ? (c.self ? verdict('The leadscrew is self-locking: friction holds the load when the motor stops (but vibration can still creep it).', 'good') : verdict('This leadscrew back-drives: the load will run down when unpowered. Use a finer lead or a brake.', 'warn')) : null);
    fig.replaceChildren(axisSvg(st, c));
    let t0 = 0; const pts = []; for (const [dt, T] of c.seg) { if (dt <= 0) continue; pts.push([t0, T], [t0 + dt, T]); t0 += dt; }
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Motor torque', pts }], { xlab: 'Time in one cycle (s)', ylab: 'Torque (N·m)', unit: 'N·m', H: 180, hlines: [{ y: c.Trms, label: 'RMS', color: C.AMBER }] }) || '');
  }
  bind('mech.linax', st, I, render); render();
  return card('Linear axis and servo sizing', 'torque, speed and inertia for a screw or belt axis', presetRow('mech.linax', st, I, APRE, render, 'Drive (changes the mechanics)'), ctl, fig, out, ch.node, leg,
    note('Torque = force × lead ÷ (2π η) plus (motor + screw + load ÷ η inertia) × angular acceleration. Leadscrew efficiency tan λ ÷ tan(λ + φ) on a 30° trapezoidal thread, self-locking when φ > λ. Critical speed f·dr ÷ L² × 10⁷ rpm (dr and L in mm) with root diameter about 0.85 d. Add a safety margin of 1.5–2 on torque and check the motor curve at the top speed.'));
}

// ---------- rail life ----------
const RPRE = {
  ball: { name: 'Ball carriages', type: 'ball', C: 8000, C0: 13500, n: 4, m: 120, F: 0, e: 60, D: 150, fw: 1.5, stroke: 400, cpm: 10 },
  roller: { name: 'Roller carriages (heavy, stiff)', type: 'roller', C: 40000, C0: 75000, n: 4, m: 1500, F: 0, e: 150, D: 300, fw: 1.5, stroke: 600, cpm: 6 },
};
function railCalc(s) {
  const n = Math.max(2, Math.round(s.n)), W = s.m * g + (+s.F), Pmax = W / n + 2 * W * Math.abs(s.e) / (n * s.D), Pmin = Math.max(0, W / n - 2 * W * Math.abs(s.e) / (n * s.D));
  const p = s.type === 'roller' ? 10 / 3 : 3, L0 = s.type === 'roller' ? 100 : 50, Lkm = (s.C / (s.fw * Pmax)) ** p * L0, hours = Lkm * 1e6 / (2 * s.stroke * s.cpm * 60);
  return { n, W, Pmax, Pmin, p, L0, Lkm, hours, fs: s.C0 / Pmax };
}
function railSvg(s, c) {
  const roller = s.type === 'roller', k = [title(16, 18, 'Carriages share the load; an offset loads one end more')];
  const x0 = 40, x1 = 410, y = 150, cx = (x0 + x1) / 2, half = Math.min(130, s.D / 2 * 0.6);
  const [gd, gu] = shade('#a3afbf', '#5d6878', 0, y - 52, 0, y - 40);
  k.push(gd, rect(x0 - 10, y + 10, x1 - x0 + 20, 12, '#3a4556', { s: '#8d99ab', sw: 1 }), rect(x0, y, x1 - x0, 10, '#8f9bad', { s: '#c3ccd8', sw: 0.8 }));
  for (let x = x0 + 15; x < x1; x += 30) k.push(sv('circle', { cx: x, cy: y + 5, r: 2, fill: '#3a4556' }));
  k.push(T(x0 + 4, y + 8, 'rail', { a: 'start', s: 8, c: '#1d232c' }), T(x0 - 6, y + 34, 'machine bed', { a: 'start', s: 9.5 }));
  const ex = Math.max(-half, Math.min(half, s.e * 0.6)), sc = 46 / Math.max(c.Pmax, 1), sg = Math.sign(s.e || 1);
  const g1 = sv('g', {}, ...railBlock(cx - half - 22, y - 38, 44, 38, { roller }), ...railBlock(cx + half - 22, y - 38, 44, 38, { roller }), rect(cx - half - 30, y - 52, 2 * half + 60, 14, gu, { s: '#c3ccd8', sw: 0.8, rx: 2 }),
    rect(cx + ex - 30, y - 94, 60, 42, '#b8862b', { s: C.AMBER, rx: 2, op: 0.9 }), T(cx + ex, y - 70, `${s.m} kg`, { s: 10.5, c: C.INK, w: 600 }), ...arrow(cx + ex, y - 120, cx + ex, y - 96, C.RED, 2), ln(cx, y - 52, cx, y - 118, { c: '#5b6676', d: '3 3' }));
  // load on each carriage: the one under the offset load takes more
  g1.append(...arrow(cx + sg * half, y + 70, cx + sg * half, y + 70 - c.Pmax * sc, C.AMBER, 2), ...arrow(cx - sg * half, y + 70, cx - sg * half, y + 70 - Math.max(2, c.Pmin * sc), C.AMBER, 1.4));
  k.push(MO.sway(g1, 30, 0, 4));
  k.push(T(cx + sg * half, y + 84, `${fmt(c.Pmax, 0)} N`, { s: 10, c: C.AMBER }), T(cx - sg * half, y + 84, `${fmt(c.Pmin, 0)} N`, { s: 10, c: C.AMBER }));
  if (s.e) k.push(T(cx + ex + 36, y - 108, `offset ${s.e} mm`, { a: 'start', s: 10 }));
  k.push(...results(452, 44, [['life', `${fmt(c.Lkm, 0)} km`], ['in service', c.hours > 1e5 ? `${fmt(c.hours / 8760, 0)} years` : `${fmt(c.hours, 0)} h`, c.hours > 20000 ? C.GREEN : c.hours > 5000 ? C.AMBER : C.RED], ['static safety', fmt(c.fs, 1), c.fs >= 3 ? C.GREEN : c.fs >= 1.5 ? C.AMBER : C.RED]]));
  k.push(ii(x1 - 16, y - 8, 'lmrail'), ii(cx + half + 34, y - 30, 'lmcar'));
  return mk(600, 244, 'Linear guide carriage loads', k);
}
function railCard() {
  const st = state('mech.linrail', Object.assign({ preset: 'ball' }, RPRE.ball));
  const I = { type: sel(st.type, [['ball', 'Ball'], ['roller', 'Roller']]), C: num(st.C, { min: 1 }), C0: num(st.C0, { min: 1 }), n: num(st.n, { min: 2, step: 1 }), m: num(st.m, { min: 0 }), F: num(st.F), e: num(st.e), D: num(st.D, { min: 1 }), fw: num(st.fw, { min: 1, step: 0.1 }), stroke: num(st.stroke, { min: 1 }), cpm: num(st.cpm, { min: 0.01 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = railCalc(st);
    ctl.replaceChildren(controls(field('Carriage type', I.type), field('Dynamic rating C per carriage (N)', I.C), field('Static rating C0 (N)', I.C0), field('Carriages', I.n, 'in two rows along the travel'), field('Load mass (kg)', I.m), field('Extra downward force (N)', I.F),
      field('Load offset along the travel (mm)', I.e), field('Carriage spacing along the travel (mm)', I.D), field('Load factor fw', I.fw, '1–1.2 smooth, 1.5–2 shocks'), field('Stroke (mm)', I.stroke), field('Cycles per minute', I.cpm, 'out and back')));
    out.replaceChildren(tiles(tile('Rated life', fmt(c.Lkm, 0), 'km', `(C ÷ fw·P)^${c.p === 3 ? '3' : '10/3'} × ${c.L0} km`), tile('Service life', c.hours > 1e5 ? fmt(c.hours / 8760, 0) : fmt(c.hours, 0), c.hours > 1e5 ? 'years' : 'hours', 'running continuously'),
      tile('Most loaded carriage', fmt(c.Pmax, 0), 'N', `least ${fmt(c.Pmin, 0)} N`), tile('Static safety', fmt(c.fs, 1), '', 'C0 ÷ P, at least 1.5–3')),
      c.fs < 1.5 ? verdict('Static safety under 1.5: dents in the raceway from shocks or the static load. Use larger carriages.', 'bad') : null,
      c.Pmin === 0 && st.e ? verdict('The offset lifts the lightly loaded carriages: they carry a moment in reverse. Space them wider or move the load towards the middle.', 'warn') : null);
    fig.replaceChildren(railSvg(st, c));
    const ps = Array.from({ length: 50 }, (_, i) => c.Pmax * (0.3 + i * 1.7 / 49));
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Life', pts: ps.map(P => [P, (st.C / (st.fw * P)) ** c.p * c.L0]) }], { xlab: 'Load on the carriage (N)', ylab: 'Life (km)', logy: true, H: 170, points: [{ x: c.Pmax, y: c.Lkm, label: 'you' }] }) || '');
  }
  bind('mech.linrail', st, I, render); render();
  return card('Linear guide life', 'carriage loads and rated travel', presetRow('mech.linrail', st, I, RPRE, render, 'Carriage type (changes the life law)'), ctl, fig, out, ch.node, leg,
    note('ISO 14728: life (C ÷ P)³ × 50 km for balls, (C ÷ P)^(10/3) × 100 km for rollers, when C is quoted at 50 km and 100 km respectively (some makers quote balls at 100 km: then C is 1.26 times higher for the same carriage). Moments about the rail axis and side loads add to P; use the maker\'s equivalent load formula for those.'));
}

function refCard() {
  return card('Linear motion reference', 'efficiencies, end fixing and motor choice',
    h4('Efficiency'),
    table(['Drive', 'Efficiency', 'Back-drives?'], [['Ballscrew', '85–95%', 'yes: needs a brake when vertical'], ['Leadscrew, plastic nut', '35–65%', 'coarse leads yes, fine leads no'], ['Leadscrew, bronze nut', '20–50%', 'usually self-locking below about 4° lead angle'], ['Toothed belt', '90–98%', 'yes'], ['Rack and pinion', '90–96%', 'yes']]),
    h4('Screw end fixing factor f (critical speed)'),
    table(['Ends', 'f'], Object.values(FIX).map(([n, f]) => [n, f])),
    h4('Choosing'),
    list(['Stepper: cheap, holds position open-loop, torque falls fast with speed; size for half its pull-out torque at the top speed.', 'Servo: closed-loop, high peak torque (about 3 × continuous) and speed; size for RMS torque and the inertia ratio.',
      'Ballscrew for force and precision over short to medium strokes; belt for long, fast strokes; leadscrew for low duty, cheap or self-locking vertical axes.', 'A gearbox of ratio i multiplies torque by i, divides speed by i and the reflected load inertia by i².', 'Lubricate rails and screws as the maker says: life ratings assume clean, lubricated running.']),
    note('Typical values; take ratings from the manufacturer\'s catalogue.'));
}

$('#view-linear')?.replaceChildren(grid(col(axisCard()), col(railCard(), refCard())));
window.CMS.linear = { axisCalc, railCalc, FIX };
})();
