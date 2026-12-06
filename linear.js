/* Mechanical › Machine elements › Linear motion & servos: sizing a ballscrew, leadscrew or belt axis (forces, motor speed,
   torque through a trapezoidal or triangular move, RMS torque, inertia ratio, screw critical speed and self-locking), and
   linear guide carriage life from the load and its offset. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox } = U;
const { C, T, ln, arrow, dimL, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow } = window.CMS.fk;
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
function axisSvg(s, c) {
  const vert = s.orient === 'v', k = [title(16, 18, s.drive === 'belt' ? 'Belt axis: pulley, belt and carriage' : vert ? 'Vertical screw axis lifting a load' : 'Screw axis: motor, screw and carriage')];
  const y = 104, x0 = 40, x1 = 420;
  // motor and coupling
  k.push(rect(x0, y - 22, 44, 44, '#56657c', { s: C.STEEL, rx: 4 }), T(x0 + 22, y + 36, 'motor', { s: 10 }), rect(x0 + 44, y - 7, 14, 14, '#7a8597'));
  if (s.drive === 'belt') {
    k.push(sv('circle', { cx: x0 + 72, cy: y, r: 14, fill: '#3a4556', stroke: C.STEEL }), sv('circle', { cx: x1 - 14, cy: y, r: 14, fill: '#3a4556', stroke: C.STEEL }));
    const bp = `M${x0 + 72} ${y - 14} L${x1 - 14} ${y - 14} A14 14 0 0 1 ${x1 - 14} ${y + 14} L${x0 + 72} ${y + 14} A14 14 0 0 1 ${x0 + 72} ${y - 14}`;
    k.push(path(bp, { c: '#2c2f36', w: 4 }), ...MO.dash(bp, { c: '#9aa4b2', speed: 60, w: 2 }));
  } else {
    k.push(rect(x0 + 58, y - 10, 12, 20, '#7a8597'), rect(x1 - 12, y - 10, 12, 20, '#7a8597'), T(x0 + 64, y + 26, s.fix[0] === 'f' ? 'fixed' : 'simple', { s: 9 }), T(x1 - 6, y + 26, s.fix[1] === 'f' ? 'fixed' : s.fix[1] === 's' ? 'simple' : 'free', { s: 9 }));
    const sp = []; for (let x = x0 + 72; x < x1 - 14; x += 8) sp.push(ln(x, y - 6, x + 6, y + 6, { c: '#9aa4b2', w: 1.2 }));
    k.push(rect(x0 + 70, y - 6, x1 - x0 - 84, 12, '#4a5568'), ...sp);
  }
  // carriage moving back and forth with the load
  const cx = (x0 + x1) / 2, car = sv('g', {}, rect(cx - 34, y - 24, 68, 18, '#3a4f6b', { s: C.STEEL, rx: 3 }), rect(cx - 26, y - 56, 52, 32, '#b8862b', { s: C.AMBER, rx: 2, op: 0.85 }), T(cx, y - 36, `${s.m} kg`, { s: 10.5, c: C.INK, w: 600 }));
  k.push(MO.sway(car, Math.min(110, s.s / 4), 0, s.t * 2 + s.dwell * 2));
  if (vert) k.push(...arrow(cx + 50, y - 60, cx + 50, y - 30, C.RED, 1.8), T(cx + 56, y - 46, 'weight', { a: 'start', s: 10, c: C.RED }));
  k.push(...dimL(x0 + 70, y + 46, x1 - 14, y + 46), T(cx, y + 60, s.drive === 'belt' ? `pulley Ø${fmt(2 * s.r, 1)} · stroke ${s.s} mm` : `L ${s.L} mm · lead ${s.lead} · Ø${s.d}`, { s: 10, c: C.INK }));
  k.push(...results(450, 44, [['peak torque', `${fmt(c.Tpk, 2)} N·m`], ['RMS torque', `${fmt(c.Trms, 2)} N·m`], ['motor speed', `${fmt(c.rpm, 0)} rpm`, s.drive !== 'belt' && c.rpm > 0.8 * c.ncr ? C.RED : C.INK], ['inertia ratio', `${fmt(c.ratio, 1)} : 1`, c.ratio <= 10 ? C.GREEN : C.AMBER]], 15));
  k.push(ii(x0 + 4, y - 40, 'lmmotor'), ii(x0 + 120, y + 8, 'lmscrew'), ii(cx + 30, y - 72, 'lmnut'), ii(574, 158, 'lmratio'));
  if (s.drive !== 'belt') k.push(ii(x1 - 30, y - 30, 'lmcrit'));
  return mk(600, 186, 'Linear axis drive', k);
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
  const k = [title(16, 18, 'Carriages share the load; an offset loads one end more')];
  const x0 = 50, x1 = 400, y = 140, cx = (x0 + x1) / 2, half = Math.min(140, s.D / 2 * 0.6), still = MO.still();
  k.push(rect(x0, y, x1 - x0, 14, '#7a8597', { s: C.STEEL }), T(x0 + 6, y + 26, 'rail', { a: 'start', s: 10 }));
  const ex = Math.max(-half, Math.min(half, s.e * 0.6)), sc = 50 / Math.max(c.Pmax, 1);
  const g1 = sv('g', {}, rect(cx - half - 24, y - 16, 48, 16, '#3a4f6b', { s: C.STEEL, rx: 3 }), rect(cx + half - 24, y - 16, 48, 16, '#3a4f6b', { s: C.STEEL, rx: 3 }), rect(cx - half - 30, y - 28, 2 * half + 60, 12, '#56657c', { s: C.STEEL }),
    rect(cx + ex - 30, y - 70, 60, 42, '#b8862b', { s: C.AMBER, rx: 2, op: 0.85 }), T(cx + ex, y - 46, `${s.m} kg`, { s: 10.5, c: C.INK, w: 600 }), ...arrow(cx + ex, y - 100, cx + ex, y - 72, C.RED, 2), ln(cx, y - 28, cx, y - 110, { c: '#5b6676', d: '3 3' }));
  // reactions under each carriage pair: front heavier for a positive offset
  const front = c.Pmax, rear = c.Pmin;
  g1.append(...arrow(cx + Math.sign(s.e || 1) * half, y + 64, cx + Math.sign(s.e || 1) * half, y + 64 - front * sc, C.AMBER, 2), ...arrow(cx - Math.sign(s.e || 1) * half, y + 64, cx - Math.sign(s.e || 1) * half, y + 64 - Math.max(2, rear * sc), C.AMBER, 1.4));
  k.push(MO.sway(g1, 30, 0, 4));
  k.push(T(cx + Math.sign(s.e || 1) * half, y + 78, `${fmt(c.Pmax, 0)} N`, { s: 10, c: C.AMBER }), T(cx - Math.sign(s.e || 1) * half, y + 78, `${fmt(c.Pmin, 0)} N`, { s: 10, c: C.AMBER }));
  if (s.e) k.push(T(cx + ex / 2, y - 112, `offset ${s.e} mm`, { s: 10 }));
  k.push(...results(450, 44, [['life', `${fmt(c.Lkm, 0)} km`], ['in service', c.hours > 1e5 ? `${fmt(c.hours / 8760, 0)} years` : `${fmt(c.hours, 0)} h`, c.hours > 20000 ? C.GREEN : c.hours > 5000 ? C.AMBER : C.RED], ['static safety', fmt(c.fs, 1), c.fs >= 3 ? C.GREEN : c.fs >= 1.5 ? C.AMBER : C.RED]]));
  k.push(ii(x1 - 20, y - 6, 'lmrail'), ii(cx + half + 30, y - 30, 'lmcar'));
  return mk(600, 230, 'Linear guide carriage loads', k);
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
