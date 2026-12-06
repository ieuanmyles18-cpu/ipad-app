/* Mechanical › Making › Moulding & casting: injection moulding clamp force and shot size (cavity pressure rising with the
   flow length to wall ratio), cooling time and cycle, mould shrinkage; casting solidification time (Chvorinov) with a riser
   sized by the modulus and feed volume, pattern allowance; design rules for walls, ribs, bosses and draft. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, interp } = U;
const { C, T, ln, arrow, dimL, rect, path, mk, figBox, title, h4, grid, col, table, list, results } = window.CMS.fk;
const MO = window.CMS.mo, ii = (...a) => U.ii(...a);
const $ = s => document.querySelector(s);

U.infoDefs({
  mdclamp: { t: 'Clamp force', d: 'The force holding the mould halves shut against the melt pressure acting on the projected area of the cavities and runners.', use: 'Too little and the mould opens a fraction: flash along the parting line. Keep 10–20% margin on the machine rating.' },
  mdgate: { t: 'Gate and runner', d: 'The channel the melt flows through from the nozzle into the cavity.', use: 'Gate into the thickest section so it packs out; a long thin flow path needs more pressure (and clamp force).' },
  mdflow: { t: 'Flow length to wall ratio', d: 'The longest distance the melt must travel divided by the wall thickness.', use: 'Above about 100 : 1 the pressure needed climbs fast; above 200–300 : 1 many materials will not fill. Add gates or thicken walls.' },
  mdcool: { t: 'Cooling time', d: 'Time for the centre of the wall to cool to the ejection temperature: it grows with the wall thickness squared.', use: 'Usually most of the cycle. A wall twice as thick takes four times as long, which is why moulded walls are kept thin and even.' },
  mdtemp: { t: 'Temperature through the wall', d: 'Hot melt in the middle, the mould steel at each face.', use: 'The centre is last to freeze; ejecting too soon leaves sink marks and warp.' },
  mdmod: { t: 'Casting modulus', d: 'Volume divided by cooling surface area, V/A. Solidification time is about B·(V/A)² (Chvorinov).', use: 'Thick, compact sections freeze last. A riser must have a larger modulus than the section it feeds so it stays liquid longer.' },
  mdriser: { t: 'Riser (feeder)', d: 'A reservoir of liquid metal that feeds the casting as it shrinks on freezing.', use: 'Size it so it freezes after the casting (modulus at least 1.2 times) and holds enough metal for the shrinkage. Insulating sleeves make it smaller.' },
  mdsolid: { t: 'Solidification front', d: 'The boundary between solid and liquid metal moving in from the mould walls.', use: 'It should move steadily towards the riser (directional solidification); an isolated hot spot shrinks into a cavity.' },
});

// name, cavity pressure at flow ratio 100 (MPa), melt, mould, eject (°C), diffusivity (mm²/s), shrinkage (%), density (g/cm³)
const PLAS = {
  pp: ['PP', 30, 230, 40, 90, 0.075, 1.8, 0.905], hdpe: ['PE-HD', 30, 230, 30, 80, 0.12, 2.5, 0.95], abs: ['ABS', 40, 240, 60, 90, 0.09, 0.5, 1.05], pa66: ['PA66', 50, 285, 80, 150, 0.1, 1.5, 1.14],
  pc: ['PC', 60, 300, 90, 130, 0.12, 0.6, 1.2], pom: ['POM', 55, 210, 90, 120, 0.1, 2.0, 1.41], pagf: ['PA6 GF30', 60, 280, 85, 160, 0.13, 0.5, 1.36],
};
const RATIO = [[0, 1], [100, 1], [150, 1.2], [200, 1.45], [250, 1.75], [300, 2.1], [400, 2.8]];

// ---------- clamp force and shot ----------
function clampCalc(s) {
  const [name, p0, , , , , shr, rho] = PLAS[s.mat] || PLAS.abs, ratio = s.Lf / s.t, f = interp(RATIO, Math.min(ratio, 400)), p = p0 * f;
  const A = s.A * s.cav * (1 + s.run / 100) * 100, F = p * A / 1000, shot = (s.V * s.cav) * (1 + s.run / 100) * rho, use = s.barrel > 0 ? shot / (s.barrel * rho * 0.9) : NaN;
  return { name, p, f, ratio, F, tonnes: F / 9.81, need: F * 1.15, shot, use, shr, rho };
}
function clampSvg(s, c) {
  const k = [title(16, 18, 'Melt pressure pushes the mould halves apart')];
  const cx = 220, y = 124, still = MO.still();
  k.push(rect(80, y - 60, 280, 52, '#56657c', { s: C.STEEL }), rect(80, y + 8, 280, 52, '#56657c', { s: C.STEEL }), T(220, y - 66, 'moving half', { s: 10 }), T(220, y + 74, 'fixed half', { s: 10 }));
  // cavity: a cup-shaped part split on the parting line, filling from the sprue
  const cav = `M140 ${y - 8} L140 ${y - 36} L300 ${y - 36} L300 ${y - 8} L288 ${y - 8} L288 ${y - 26} L152 ${y - 26} L152 ${y - 8} Z`;
  k.push(rect(80, y - 8, 280, 16, '#3a4556'), path(cav, { f: '#1d232c', c: C.STEEL, w: 1 }));
  const fill = path(cav, { f: '#e48a3c', c: 'none', op: 0.85 }); if (!still) fill.append(sv('animate', { attributeName: 'fill-opacity', values: '0;0.85;0.85;0', keyTimes: '0;0.5;0.9;1', dur: '4s', repeatCount: 'indefinite' }));
  k.push(fill, rect(214, y - 8, 12, 76, '#e48a3c', { op: 0.85 }), ...MO.dots(`M220 ${y + 66} L220 ${y - 4} L160 ${y - 4} L146 ${y - 30}`, { n: 3, dur: 2, r: 2.6, c: '#ffd6a8' }), ...MO.dots(`M220 ${y + 66} L220 ${y - 4} L280 ${y - 4} L294 ${y - 30}`, { n: 3, dur: 2, r: 2.6, c: '#ffd6a8' }));
  for (const x of [96, 344]) k.push(MO.tug(arrow(x, y - 92, x, y - 64, C.BLUE, 2.2), 0, 4), MO.tug(arrow(x, y + 92, x, y + 64, C.BLUE, 2.2), 0, -4));
  k.push(T(104, y - 76, 'clamp', { a: 'start', s: 10, c: C.BLUE }), ...arrow(250, y - 14, 250, y - 32, C.RED, 1.6), T(258, y - 18, `${fmt(c.p, 0)} MPa`, { a: 'start', s: 10, c: C.RED, h: 1 }));
  k.push(...results(420, 40, [['clamp force', `${fmt(c.F, 0)} kN`], ['about', `${fmt(c.tonnes, 0)} t`], ['flow ratio', `${fmt(c.ratio, 0)} : 1`, c.ratio <= 150 ? C.GREEN : c.ratio <= 250 ? C.AMBER : C.RED], ['shot', `${fmt(c.shot, 0)} g`]], 15));
  k.push(ii(352, y - 90, 'mdclamp'), ii(232, y + 40, 'mdgate'), ii(306, y - 50, 'mdflow'));
  return mk(600, 226, 'Injection mould clamp force', k);
}
function clampCard() {
  const st = state('mech.mdclamp', { mat: 'abs', A: 80, cav: 2, run: 15, t: 2, Lf: 150, V: 30, barrel: 150 });
  const I = { mat: sel(st.mat, Object.entries(PLAS).map(([k, p]) => [k, p[0]])), A: num(st.A, { min: 0.1 }), cav: num(st.cav, { min: 1, step: 1 }), run: num(st.run, { min: 0 }), t: num(st.t, { min: 0.2, step: 0.1 }), Lf: num(st.Lf, { min: 1 }), V: num(st.V, { min: 0.01 }), barrel: num(st.barrel, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = clampCalc(st);
    ctl.replaceChildren(controls(field('Material', I.mat), field('Projected area per part (cm²)', I.A, 'seen along the mould opening'), field('Cavities', I.cav), field('Runner adds (%)', I.run, '0 for hot runners'), field('Wall thickness (mm)', I.t), field('Longest flow length (mm)', I.Lf, 'gate to the furthest point'), field('Part volume (cm³)', I.V), field('Machine shot capacity (cm³)', I.barrel)));
    out.replaceChildren(tiles(tile('Clamp force', fmt(c.F, 0), 'kN', `${fmt(c.tonnes, 0)} tonnes; choose a ${fmt(Math.ceil(c.need / 9.81 / 10) * 10, 0)} t machine`), tile('Cavity pressure', fmt(c.p, 0), 'MPa', `× ${fmt(c.f, 2)} for the flow ratio`), tile('Flow ratio', `${fmt(c.ratio, 0)} : 1`, '', 'flow length ÷ wall'),
      tile('Shot weight', fmt(c.shot, 0), 'g', `${c.name} at ${c.rho} g/cm³`), isFinite(c.use) ? tile('Barrel use', fmt(c.use * 100, 0), '%', 'keep 20–80%') : null),
      c.ratio > 250 ? verdict('Flow ratio over 250 : 1: the melt may freeze before the cavity fills. Add gates, thicken the wall or use an easy-flow grade.', 'bad') : null,
      c.use > 0.8 ? verdict('Over 80% of the shot capacity: the melt has too little time to plasticise evenly. Use a larger barrel.', 'warn') : c.use < 0.2 ? verdict('Under 20% of the shot capacity: the melt stays in the barrel too long and degrades. Use a smaller machine.', 'warn') : null);
    fig.replaceChildren(clampSvg(st, c));
    const rs = Array.from({ length: 41 }, (_, i) => 50 + i * 7.5);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Clamp force', pts: rs.map(r => [r, PLAS[st.mat][1] * interp(RATIO, r) * st.A * st.cav * (1 + st.run / 100) * 100 / 1000]) }], { xlab: 'Flow length ÷ wall thickness', ylab: 'Clamp force (kN)', unit: 'kN', ylo: 0, H: 170, points: [{ x: Math.min(c.ratio, 350), y: c.F, label: 'you' }] }) || '');
  }
  bind('mech.mdclamp', st, I, render); render();
  return card('Injection moulding: clamp force and shot', 'how big a machine the part needs', ctl, fig, out, ch.node, leg,
    note('Force = cavity pressure × projected area of all cavities and runners. Cavity pressures are typical values for a 100 : 1 flow ratio, rising with longer, thinner flow; mould-flow simulation gives the real figure for a demanding part. Machines are sized in tonnes force (1 t ≈ 9.81 kN).'));
}

// ---------- cooling time ----------
function coolCalc(s) {
  const [name, , Tm0, Tw0, Te0, a, shr] = PLAS[s.mat] || PLAS.abs, Tm = s.Tm || Tm0, Tw = s.Tw || Tw0, Te = s.Te || Te0;
  const arg = 8 / Math.PI ** 2 * (Tm - Tw) / (Te - Tw), tc = arg > 1 ? s.t ** 2 / (Math.PI ** 2 * a) * Math.log(arg) : 0;
  const cyc = tc + (+s.fill) + (+s.hold) + (+s.open), rate = 3600 / cyc * s.cav;
  return { name, Tm, Tw, Te, a, tc, cyc, rate, shr, mouldDim: s.D / (1 - shr / 100) };
}
function coolSvg(s, c) {
  const k = [title(16, 18, 'Temperature through the wall as it cools')];
  const x0 = 70, x1 = 330, y0 = 40, h = 130, X = f => x0 + 40 + f * (x1 - x0 - 80), Y = T0 => y0 + h - (T0 - c.Tw + 10) / (c.Tm - c.Tw + 20) * h, still = MO.still();
  k.push(rect(x0, y0, 40, h, '#56657c', { s: C.STEEL }), rect(x1 - 40, y0, 40, h, '#56657c', { s: C.STEEL }), rect(x0 + 40, y0, x1 - x0 - 80, h, '#2e3540'), T(x0 + 20, y0 + h + 14, 'mould', { s: 10 }), T(x1 - 20, y0 + h + 14, 'mould', { s: 10 }), T((x0 + x1) / 2, y0 + h + 14, `wall ${s.t} mm`, { s: 10, c: C.INK }));
  // profiles at a few instants: first Fourier term, T − Tw ∝ cos(πx/s) · exp(−π²αt/s²)
  const prof = f => Array.from({ length: 31 }, (_, i) => { const x = i / 30, T0 = c.Tw + (c.Tm - c.Tw) * Math.min(1, 4 / Math.PI * Math.sin(Math.PI * x) * f); return `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(T0).toFixed(1)}`; }).join(' ');
  const fs = [1, 0.6, 0.35, (c.Te - c.Tw) / (c.Tm - c.Tw) * Math.PI / 4];
  fs.forEach((f, i) => k.push(path(prof(f), { c: i === 3 ? C.GREEN : '#e48a3c', w: i === 3 ? 2.2 : 1.2, op: 0.7, d: i === 3 ? null : '3 3' })));
  const live = path(prof(1), { c: '#ff8a5c', w: 2.4 }); if (!still) live.append(sv('animate', { attributeName: 'd', values: fs.map(prof).join(';'), dur: '5s', repeatCount: 'indefinite' }));
  k.push(live, ln(x0 + 40, Y(c.Te), x1 - 40, Y(c.Te), { c: C.GREEN, d: '4 3' }), T(x1 - 44, Y(c.Te) - 4, `eject ${c.Te} °C`, { a: 'end', s: 9.5, c: C.GREEN }), T(X(0.5), Y(c.Tm) - 6, `melt ${c.Tm} °C`, { s: 9.5, c: '#ff8a5c' }));
  k.push(...MO.waves(x0 + 36, y0 + 30, x0 + 36, y0 + h - 30, 3, 180, { len: 22, c: '#ff8a5c', op: 0.7 }), ...MO.waves(x1 - 36, y0 + 30, x1 - 36, y0 + h - 30, 3, 0, { len: 22, c: '#ff8a5c', op: 0.7 }));
  k.push(...results(400, 40, [['cooling', `${fmt(c.tc, 1)} s`], ['cycle', `${fmt(c.cyc, 1)} s`], ['parts per hour', fmt(c.rate, 0)], ['mould size for part', `${fmt(c.mouldDim, 2)} mm`]], 15));
  k.push(ii(X(0.5) + 50, Y(c.Tm) - 4, 'mdtemp'), ii(560, 54, 'mdcool'));
  return mk(600, 196, 'Cooling through the wall', k);
}
function coolCard() {
  const st = state('mech.mdcool', { mat: 'abs', t: 2, Tm: 0, Tw: 0, Te: 0, fill: 1, hold: 3, open: 4, cav: 2, D: 100 });
  const I = { mat: sel(st.mat, Object.entries(PLAS).map(([k, p]) => [k, p[0]])), t: num(st.t, { min: 0.2, step: 0.1 }), Tm: num(st.Tm, { min: 0 }), Tw: num(st.Tw, { min: 0 }), Te: num(st.Te, { min: 0 }), fill: num(st.fill, { min: 0, step: 0.1 }), hold: num(st.hold, { min: 0, step: 0.5 }), open: num(st.open, { min: 0, step: 0.5 }), cav: num(st.cav, { min: 1, step: 1 }), D: num(st.D, { min: 0.1 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = coolCalc(st);
    ctl.replaceChildren(controls(field('Material', I.mat), field('Wall thickness (mm)', I.t), field('Melt (°C, 0 = typical)', I.Tm), field('Mould (°C, 0 = typical)', I.Tw), field('Eject at (°C, 0 = typical)', I.Te), field('Fill time (s)', I.fill), field('Hold time (s)', I.hold), field('Open, eject, close (s)', I.open), field('Cavities', I.cav), field('A part dimension (mm)', I.D, 'for the mould size')));
    if (!(c.Te > c.Tw && c.Tm > c.Te)) { out.replaceChildren(verdict('Needs melt > eject > mould temperature.', 'warn')); fig.replaceChildren(); return; }
    out.replaceChildren(tiles(tile('Cooling time', fmt(c.tc, 1), 's', `s² ÷ π²α · ln(8/π² · ΔT ratio)`), tile('Cycle time', fmt(c.cyc, 1), 's', `cooling is ${fmt(c.tc / c.cyc * 100, 0)}% of it`), tile('Output', fmt(c.rate, 0), 'parts/h', `${st.cav} cavities`),
      tile('Shrinkage', fmt(c.shr, 1), '%', `cut the mould at ${fmt(c.mouldDim, 3)} mm`)),
      st.t > 4 ? verdict('Walls over 4 mm cool slowly and sink: core them out to an even thinner wall with ribs.', 'warn') : null,
      c.shr >= 1.5 ? note(`${c.name} is semi-crystalline: shrinkage is high and differs along and across the flow, so warp needs even walls and gate position. Get the grade's data sheet values.`) : null);
    fig.replaceChildren(coolSvg(st, c));
    const ts = Array.from({ length: 40 }, (_, i) => 0.5 + i * 5.5 / 39), [, , , , , a] = PLAS[st.mat], arg = 8 / Math.PI ** 2 * (c.Tm - c.Tw) / (c.Te - c.Tw);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Cooling time', pts: ts.map(t => [t, t * t / (Math.PI ** 2 * a) * Math.log(arg)]) }], { xlab: 'Wall thickness (mm)', ylab: 'Cooling time (s)', unit: 's', ylo: 0, H: 170, points: [{ x: st.t, y: c.tc, label: 'you' }] }) || '');
  }
  bind('mech.mdcool', st, I, render); render();
  return card('Cooling time, cycle and shrinkage', 'why moulded walls are thin and even', ctl, fig, out, ch.node, leg,
    note('Cooling of a plate from both faces to the ejection temperature at its centre (first term of the series). Typical melt, mould and ejection temperatures and diffusivity per material; shrinkage is a typical value and varies with grade, wall, packing and direction.'));
}

// ---------- casting ----------
// metal: name, Chvorinov constant in sand B (s/mm²), volumetric shrinkage on freezing (%), pattern allowance (%)
const METAL = { al: ['Aluminium alloy', 2.2, 6.0, 1.3], steel: ['Carbon steel', 2.6, 3.0, 2.0], gi: ['Grey cast iron', 2.4, 1.0, 1.0], bronze: ['Bronze', 2.4, 5.0, 1.6] };
function castCalc(s) {
  const [name, B0, beta, pat] = METAL[s.metal] || METAL.al, B = B0 * (s.mould === 'metal' ? 0.15 : 1);
  const V = s.L * s.W * s.T, A = 2 * (s.L * s.W + s.L * s.T + s.W * s.T), Mc = V / A, tc = B * Mc * Mc;
  // cylindrical riser H = 1.5D on top: cooling area = side + top; modulus = D·1.5D / (4·1.5 + 1)·... = 1.5D/7
  const Mr = 1.2 * Mc, Dm = Mr * 7 / 1.5, eff = s.sleeve === 'yes' ? 0.3 : 0.14;
  const Vr = d => Math.PI * d * d / 4 * 1.5 * d;
  let Dv = Dm; for (let i = 0; i < 60 && eff * Vr(Dv) < beta / 100 * (V + Vr(Dv)); i++) Dv *= 1.05;
  const D = Math.max(s.sleeve === 'yes' ? Dm * 0.8 : Dm, Dv);
  return { name, B, beta, pat, V, A, Mc, tc, Mr, Dm, Dv, D, H: 1.5 * D, tr: B * (1.5 * D / 7) ** 2, eff, yieldPct: V / (V + Vr(D)) * 100 };
}
function castSvg(s, c) {
  const k = [title(16, 18, 'Casting with a riser on top: the riser freezes last')];
  const sc = Math.min(220 / s.L, 112 / (s.T + c.H), 2), cw = s.L * sc, ch = Math.max(8, s.T * sc), x0 = 60, yb = 172, rd = c.D * sc, rh = c.H * sc, rx = x0 + cw / 2 - rd / 2, still = MO.still();
  k.push(rect(x0 - 20, yb - ch - rh - 20, cw + 40, ch + rh + 34, '#4a4234', { s: '#6b5f4a' }), T(x0 - 14, yb - ch - rh - 6, 'sand mould', { a: 'start', s: 9.5, c: '#c8b48a' }));
  k.push(rect(x0, yb - ch, cw, ch, '#e48a3c', { op: 0.9 }), rect(rx, yb - ch - rh, rd, rh, '#ffb35c', { op: 0.9 }));
  // solid shell growing inwards from the mould faces
  const shell = (x, y, w, h, dur) => { const r = rect(x, y, w, h, 'none', { s: '#9aa4b2', sw: 0 }); if (!still) { r.setAttribute('stroke', '#8d97a6'); r.append(sv('animate', { attributeName: 'stroke-width', values: `0;${Math.min(w, h)};${Math.min(w, h)}`, keyTimes: '0;0.85;1', dur: `${dur}s`, repeatCount: 'indefinite' })); } return r; };
  k.push(shell(x0, yb - ch, cw, ch, 4), shell(rx, yb - ch - rh, rd, rh, 4 * c.tr / c.tc));
  k.push(...MO.dots(`M${rx + rd / 2} ${yb - ch - rh / 2} L${rx + rd / 2} ${yb - ch / 2} L${x0 + 10} ${yb - ch / 2}`, { n: 3, dur: 3, r: 2.2, c: '#fff1c8' }), ...MO.dots(`M${rx + rd / 2} ${yb - ch - rh / 2} L${rx + rd / 2} ${yb - ch / 2} L${x0 + cw - 10} ${yb - ch / 2}`, { n: 3, dur: 3, r: 2.2, c: '#fff1c8' }));
  k.push(T(x0 + cw / 2, yb + 14, `casting ${s.L} × ${s.W} × ${s.T} mm`, { s: 10, c: C.INK }), ln(rx + rd, yb - ch - rh / 2, x0 + cw + 26, yb - ch - rh / 2, { c: C.DIM, d: '2 3' }), T(x0 + cw + 30, yb - ch - rh / 2 + 4, `riser Ø${fmt(c.D, 0)} × ${fmt(c.H, 0)}`, { a: 'start', s: 10, c: C.INK }));
  k.push(...results(420, 40, [['casting freezes', tfmt(c.tc)], ['riser freezes', tfmt(c.tr), c.tr >= c.tc * 1.3 ? C.GREEN : C.AMBER], ['riser Ø', `${fmt(c.D, 0)} mm`], ['casting yield', `${fmt(c.yieldPct, 0)}%`]], 15));
  k.push(ii(x0 + 6, yb - ch + 2, 'mdmod'), ii(rx + rd - 6, yb - ch - rh - 14, 'mdriser'), ii(x0 + cw - 20, yb - ch - 16, 'mdsolid'));
  return mk(600, 200, 'Casting solidification and riser', k);
}
const tfmt = t => t < 120 ? `${fmt(t, 0)} s` : t < 7200 ? `${fmt(t / 60, 1)} min` : `${fmt(t / 3600, 1)} h`;
function castCard() {
  const st = state('mech.mdcast', { metal: 'al', mould: 'sand', L: 200, W: 120, T: 25, sleeve: 'no' });
  const I = { metal: sel(st.metal, Object.entries(METAL).map(([k, m]) => [k, m[0]])), mould: sel(st.mould, [['sand', 'Sand'], ['metal', 'Permanent (metal) mould']]), L: num(st.L, { min: 1 }), W: num(st.W, { min: 1 }), T: num(st.T, { min: 1 }), sleeve: sel(st.sleeve, [['no', 'Open riser'], ['yes', 'Insulating sleeve']]) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = castCalc(st);
    ctl.replaceChildren(controls(field('Metal', I.metal), field('Mould', I.mould), field('Length (mm)', I.L), field('Width (mm)', I.W), field('Thickness (mm)', I.T), field('Riser', I.sleeve)));
    out.replaceChildren(tiles(tile('Modulus V/A', fmt(c.Mc, 1), 'mm', 'thicker, more compact: slower'), tile('Casting freezes in', tfmt(c.tc), '', `B·M² with B ${fmt(c.B, 2)} s/mm²`), tile('Riser', `Ø${fmt(c.D, 0)}`, 'mm', `× ${fmt(c.H, 0)} high; ${c.D > c.Dm * 1.01 ? 'set by the feed volume' : 'set by the modulus'}`),
      tile('Shrinkage to feed', fmt(c.beta, 1), '%', `riser gives about ${fmt(c.eff * 100, 0)}% of its volume`), tile('Pattern allowance', fmt(c.pat, 1), '%', 'make the pattern bigger by this')),
      c.yieldPct < 50 ? verdict('Less than half the poured metal ends up in the casting: use an insulating sleeve, or several smaller risers on thick sections.', 'warn') : null,
      note('One riser feeds a distance of roughly 4–5 times the section thickness in steel plates; longer castings need more risers or chills to make the solidification run towards them.'));
    fig.replaceChildren(castSvg(st, c));
    const ms = Array.from({ length: 50 }, (_, i) => 1 + i * Math.max(c.Mr * 1.6, 10) / 49);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Solidification time', pts: ms.map(m => [m, c.B * m * m / 60]) }], { xlab: 'Modulus V/A (mm)', ylab: 'Freezing time (min)', unit: 'min', ylo: 0, H: 170, points: [{ x: c.Mc, y: c.tc / 60, label: 'casting' }, { x: 1.5 * c.D / 7, y: c.tr / 60, label: 'riser' }] }) || '');
  }
  bind('mech.mdcast', st, I, render); render();
  return card('Casting: freezing time and riser', 'Chvorinov\'s rule and feeding the shrinkage', ctl, fig, out, ch.node, leg,
    note('Chvorinov: t = B (V/A)². B values are typical for dry sand (about 0.15 times for a metal mould) and vary with mould material and pouring temperature, so calibrate on a casting you know. Riser: cylinder 1.5 D high on top, modulus at least 1.2 times the casting, and large enough to supply the volume shrinkage at 14% (open) or 30% (sleeved) feed efficiency.'));
}

function refCard() {
  return card('Moulding and casting reference', 'design rules and shrinkage',
    h4('Plastic part design'),
    list(['Keep walls even: 1–3 mm for most parts; changes of thickness taper over 3 × the step.', 'Ribs 50–60% of the wall (40% for glossy, sink-prone materials), height up to 3 × the wall, draft 0.5° each side.', 'Bosses: outside diameter about 2 × the hole, wall 60% of the main wall, tie them to walls with ribs.',
      'Draft 1° per side minimum (0.5° on polished cores); add 1° per 0.025 mm of texture depth.', 'Inside corner radius at least 0.5 × wall, outside = inside + wall: sharp corners concentrate stress and block flow.', 'Gate into the thickest section; put weld lines where strength does not matter.']),
    h4('Shrinkage, typical'),
    table(['Material', 'Shrinkage (%)', 'Cavity pressure (MPa)'], Object.values(PLAS).map(p => [p[0], fmt(p[6], 1), fmt(p[1], 0)])),
    h4('Casting'),
    table(['Metal', 'Freezing shrinkage (%)', 'Pattern allowance (%)'], Object.values(METAL).map(m => [m[0], fmt(m[2], 1), fmt(m[3], 1)])),
    list(['Sand casting walls 4–6 mm minimum for aluminium, 6–8 mm for steel; die casting 1.5–3 mm.', 'Draft 1–3° in sand, 0.5–1° in die casting; machining allowance 1.5–3 mm per face in sand.', 'Avoid isolated thick sections (hot spots): core them out or feed them directly.']),
    note('Typical values for first sizing; use the material supplier\'s and foundry\'s data for production.'));
}

$('#view-mould')?.replaceChildren(grid(col(clampCard(), castCard()), col(coolCard(), refCard())));
window.CMS.mould = { clampCalc, coolCalc, castCalc, PLAS, METAL };
})();
