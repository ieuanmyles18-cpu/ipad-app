/* Mechanical › Making › Moulding & casting: injection moulding clamp force and shot size (cavity pressure rising with the
   flow length to wall ratio), cooling time and cycle, mould shrinkage; casting solidification time (Chvorinov) with a riser
   sized by the modulus and feed volume, pattern allowance; design rules for walls, ribs, bosses and draft. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox, interp } = U;
const { C, T, ln, arrow, dimL, rect, path, mk, figBox, title, h4, grid, col, table, list, results, shade, hatch, sand, sect, sectP, lead } = window.CMS.fk;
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
  const k = [title(16, 18, 'Injection moulding machine: the melt pressure pushes the mould open')], still = MO.still(), MELT = '#f08a3a', STEEL_A = '#55647a', STEEL_B = '#4b5a70';
  const two = s.cav >= 2, cys = two ? [80, 172] : [126], yc = 126, pl = 256, dur = 4.5;
  const [gd, gu] = shade('#8d99ab', '#4a5566', 0, 104, 0, 148);
  // tie bars behind everything
  k.push(gd, ln(190, 46, 440, 46, { c: '#7e8a9c', w: 5 }), ln(190, 206, 440, 206, { c: '#7e8a9c', w: 5 }));
  // injection unit: hopper with pellets, barrel with heater bands, screw, nozzle
  k.push(path('M50 44 L86 44 L74 84 L62 84 Z', { f: '#3a4556', c: '#8d99ab', w: 1.2 }), rect(62, 84, 12, 26, '#3a4556', { s: '#8d99ab', sw: 1 }));
  for (let i = 0; i < 9; i++) k.push(sv('circle', { cx: 57 + (i % 4) * 7 + (i > 3 ? 3 : 0), cy: 52 + Math.floor(i / 4) * 8, r: 2.2, fill: '#c9d4e2', 'fill-opacity': 0.8 }));
  k.push(rect(20, 110, 158, 32, gu, { s: '#9aa6b8', sw: 1, rx: 3 }));
  const scr = sv('g', {}, rect(24, 119, 132, 14, '#2a313c'), ...Array.from({ length: 11 }, (_, i) => ln(30 + i * 11.5, 119, 38 + i * 11.5, 133, { c: '#9aa6b8', w: 2 })), rect(156, 121, 6, 10, '#9aa6b8'));
  if (!still) scr.append(sv('animateTransform', { attributeName: 'transform', type: 'translate', values: '-14 0;0 0;0 0;-14 0', keyTimes: '0;0.35;0.85;1', dur: `${dur}s`, repeatCount: 'indefinite' }));
  k.push(rect(150, 119, 28, 14, MELT, { op: 0.9 }), scr);
  for (const x of [70, 96, 122, 148]) k.push(rect(x, 107, 14, 38, '#a2502a', { s: '#d07040', sw: 0.8, rx: 2 }), MO.pulse(rect(x + 2, 109, 10, 34, '#ff7a3c', { op: 0.35 }), 2.2));
  k.push(path(`M178 116 L192 ${yc - 3} L192 ${yc + 3} L178 136 Z`, { f: '#8d99ab', c: '#c3ccd8', w: 1 }));
  // platens
  k.push(rect(192, 36, 12, 180, gu, { s: '#9aa6b8', sw: 1 }), rect(336, 36, 14, 180, gu, { s: '#9aa6b8', sw: 1 }));
  // mould: fixed half A and moving half B in section, parting line between
  k.push(...sect(204, 52, pl - 204, 148, STEEL_A), ...sect(pl, 52, 312 - pl, 148, STEEL_B, { ang: -45 }), ln(pl, 46, pl, 206, { c: C.AMBER, w: 1, d: '4 3' }));
  // ejector box and plate behind B, pins through to the part
  k.push(rect(312, 60, 24, 132, '#2a313c', { s: '#8d99ab', sw: 1 }), rect(318, 70, 7, 112, '#7e8a9c'));
  // cavities: a cup moulded rim-on to the parting line, the core comes from B
  const cup = cy => `M214 ${cy - 18} L${pl} ${cy - 18} L${pl} ${cy - 12} L220 ${cy - 12} L220 ${cy + 12} L${pl} ${cy + 12} L${pl} ${cy + 18} L214 ${cy + 18} Z`;
  for (const cy of cys) {
    k.push(path(cup(cy), { f: '#14181e', c: '#c3ccd8', w: 1 }), rect(220, cy - 12, pl - 220, 24, STEEL_B, { s: '#8d99ab', sw: 0.8 }), ln(222, cy, 318, cy, { c: '#b9c3d0', w: 2 }));
    const f = path(cup(cy), { f: MELT, c: 'none' });
    if (!still) f.append(sv('animate', { attributeName: 'fill-opacity', values: '0;0;0.95;0.95;0', keyTimes: '0;0.3;0.55;0.85;1', dur: `${dur}s`, repeatCount: 'indefinite' }));
    else f.setAttribute('fill-opacity', 0.95);
    k.push(f);
  }
  // cooling channels in both halves, water moving
  const holes = [[238, two ? 108 : 70], [238, two ? 144 : 182], [288, 64], [288, 104], [288, 148], [288, 188]];
  for (const [x, y] of holes) k.push(sv('circle', { cx: x, cy: y, r: 4.5, fill: '#1f5a94', stroke: '#6cb4ff', 'stroke-width': 1 }), MO.pulse(sv('circle', { cx: x, cy: y, r: 2, fill: '#bfe0ff' }), 1.8));
  // sprue and runner: the melt front runs along them, then the cavities fill
  const run = two ? [`M180 ${yc} L${pl} ${yc} L${pl} ${cys[0] + 15}`, `M${pl} ${yc} L${pl} ${cys[1] - 15}`] : [`M180 ${yc} L214 ${yc}`];
  for (const d of run) { k.push(path(d, { c: '#14181e', w: 7 })); const m = sv('path', { d, fill: 'none', stroke: MELT, 'stroke-width': 5, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': '1 1' });
    if (!still) m.append(sv('animate', { attributeName: 'stroke-dashoffset', values: '1;0;0;1', keyTimes: '0;0.3;0.88;1', dur: `${dur}s`, repeatCount: 'indefinite' })); k.push(m); }
  // pressure in the cavity pushes B away; the clamp holds it
  k.push(...arrow(pl + 2, cys[0], pl + 26, cys[0], C.RED, 1.6), T(pl + 4, cys[0] - 22, `${fmt(c.p, 0)} MPa`, { a: 'start', s: 9.5, c: C.RED, h: 1 }));
  k.push(rect(350, 118, 34, 16, gu, { s: '#9aa6b8', sw: 1 }), rect(384, 100, 46, 52, '#3a4556', { s: '#9aa6b8', sw: 1.2, rx: 3 }), rect(430, 92, 8, 68, gu, { s: '#9aa6b8', sw: 1 }));
  for (const y of [74, 178]) k.push(MO.tug(arrow(378, y, 354, y, C.BLUE, 2.2), -4, 0));
  k.push(T(407, 168, 'clamp ram', { s: 9.5, c: C.BLUE }));
  // names
  k.push(T(68, 38, 'hopper', { s: 9.5, c: C.INK }), T(198, 30, 'fixed platen', { s: 9.5, c: C.INK }), T(343, 30, 'moving platen', { s: 9.5, c: C.INK }), T(256, 222, 'mould A | B', { s: 9.5, c: C.INK }));
  k.push(...lead(110, 142, 96, 162, 'heaters, screw', { a: 'end' }), ...lead(186, 126, 180, 168, 'nozzle', { a: 'middle' }), ...lead(288, 188, 304, 230, 'cooling', { a: 'start' }), ...lead(322, 182, 372, 222, 'ejectors', { a: 'start' }));
  k.push(...results(452, 40, [['clamp force', `${fmt(c.F, 0)} kN`], ['about', `${fmt(c.tonnes, 0)} t`], ['flow ratio', `${fmt(c.ratio, 0)} : 1`, c.ratio <= 150 ? C.GREEN : c.ratio <= 250 ? C.AMBER : C.RED], ['shot', `${fmt(c.shot, 0)} g`]], 15));
  k.push(ii(366, 60, 'mdclamp'), ii(170, 98, 'mdgate'), ii(two ? 216 : 222, two ? 108 : 92, 'mdflow'));
  return mk(600, 238, 'Injection moulding machine and mould', k);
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
  const wx = x0 + 40, ww = x1 - x0 - 80, melt = rect(wx, y0, ww, h, '#e48a3c', { op: 0.32 });
  if (!still) melt.append(sv('animate', { attributeName: 'fill-opacity', values: '0.45;0.12;0.45', keyTimes: '0;0.95;1', dur: '5s', repeatCount: 'indefinite' }));
  k.push(...sect(x0, y0, 40, h, '#56657c'), ...sect(x1 - 40, y0, 40, h, '#56657c', { ang: -45 }), rect(wx, y0, ww, h, '#2e3540'), melt);
  // frozen skin growing in from both mould faces
  for (const side of [0, 1]) { const sk = rect(side ? wx + ww : wx, y0, 0, h, '#8fa0b4', { op: 0.35 });
    if (!still) { sk.append(sv('animate', { attributeName: 'width', values: `0;${ww / 2};${ww / 2}`, keyTimes: '0;0.95;1', dur: '5s', repeatCount: 'indefinite' })); if (side) sk.append(sv('animate', { attributeName: 'x', values: `${wx + ww};${wx + ww / 2};${wx + ww / 2}`, keyTimes: '0;0.95;1', dur: '5s', repeatCount: 'indefinite' })); }
    else { sk.setAttribute('width', ww * 0.3); if (side) sk.setAttribute('x', wx + ww * 0.7); } k.push(sk); }
  for (const [x, y] of [[x0 + 18, y0 + 32], [x0 + 18, y0 + h - 32], [x1 - 18, y0 + 32], [x1 - 18, y0 + h - 32]]) k.push(sv('circle', { cx: x, cy: y, r: 7, fill: '#1f5a94', stroke: '#6cb4ff', 'stroke-width': 1 }), MO.pulse(sv('circle', { cx: x, cy: y, r: 3, fill: '#bfe0ff' }), 1.8));
  k.push( T(x0 + 20, y0 + h + 14, 'mould + water', { s: 9.5 }), T(x1 - 20, y0 + h + 14, 'mould + water', { s: 9.5 }), T((x0 + x1) / 2, y0 + h + 14, `wall ${s.t} mm`, { s: 10, c: C.INK }));
  // profiles at a few instants: first Fourier term, T − Tw ∝ cos(πx/s) · exp(−π²αt/s²)
  const prof = f => Array.from({ length: 31 }, (_, i) => { const x = i / 30, T0 = c.Tw + (c.Tm - c.Tw) * Math.min(1, 4 / Math.PI * Math.sin(Math.PI * x) * f); return `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(T0).toFixed(1)}`; }).join(' ');
  const fs = [1, 0.6, 0.35, (c.Te - c.Tw) / (c.Tm - c.Tw) * Math.PI / 4];
  fs.forEach((f, i) => k.push(path(prof(f), { c: i === 3 ? C.GREEN : '#e48a3c', w: i === 3 ? 2.2 : 1.2, op: 0.7, d: i === 3 ? null : '3 3' })));
  const live = path(prof(1), { c: '#ff8a5c', w: 2.4 }); if (!still) live.append(sv('animate', { attributeName: 'd', values: fs.map(prof).join(';'), dur: '5s', repeatCount: 'indefinite' }));
  k.push(live, ln(x0 + 40, Y(c.Te), x1 - 40, Y(c.Te), { c: C.GREEN, d: '4 3' }), T(x1 - 44, Y(c.Te) - 4, `eject ${c.Te} °C`, { a: 'end', s: 9.5, c: C.GREEN }), T(X(0.5), Y(c.Tm) - 6, `melt ${c.Tm} °C`, { s: 9.5, c: '#ff8a5c' }));
  k.push(...results(400, 40, [['cooling', `${fmt(c.tc, 1)} s`], ['cycle', `${fmt(c.cyc, 1)} s`], ['parts per hour', fmt(c.rate, 0)], ['mould size for part', `${fmt(c.mouldDim, 2)} mm`]], 15));
  k.push(ii(X(0.5) + 50, Y(c.Tm) - 4, 'mdtemp'), ii(x1 + 14, y0 + 10, 'mdcool'));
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
  const k = [title(16, 18, 'Sand mould in section: the riser must freeze last')], still = MO.still(), MELT = '#f08a3a', SOLID = '#8f8a84';
  const X0 = 28, X1 = 424, YT = 46, PL = 140, YB = 204, cx0 = 150;
  const sc = Math.min(250 / s.L, 54 / s.T, 88 / c.H, 2.5), cw = s.L * sc, ch = Math.max(8, s.T * sc), rd = Math.max(10, c.D * sc), rh = Math.max(12, Math.min(90, c.H * sc)), rx = cx0 + cw / 2 - rd / 2, r1 = PL + 1, r2 = PL + Math.min(ch - 1, 9);
  // flask with sand, cope over drag
  const [sd, su] = sand();
  k.push(sd, rect(X0, YT, X1 - X0, YB - YT, su), rect(X0, YT, X1 - X0, PL - YT, 'none', { s: '#9aa6b8', sw: 2.4 }), rect(X0, PL, X1 - X0, YB - PL, 'none', { s: '#9aa6b8', sw: 2.4 }));
  for (const x of [X0 - 8, X1]) k.push(rect(x, PL - 10, 8, 20, '#7e8a9c'), rect(x + 2, PL - 16, 4, 32, '#aab6c6'));
  k.push(ln(X0, PL, X1, PL, { c: C.AMBER, w: 1, d: '5 3' }));
  // pouring basin, sprue, runner and ingate, casting, riser: one connected cavity full of metal
  const cav = `M64 32 L104 32 L88 ${YT + 4} L88 ${r1} L${cx0} ${r1} L${cx0} ${PL} L${rx} ${PL} L${rx} ${PL - rh} L${rx + rd} ${PL - rh} L${rx + rd} ${PL} L${cx0 + cw} ${PL} L${cx0 + cw} ${PL + ch} L${cx0} ${PL + ch} L${cx0} ${r2} L76 ${r2} L76 ${YT + 4} Z`;
  k.push(path(cav, { f: MELT, c: '#ffd0a0', w: 1 }));
  // solidification: a solid crust grows in from the sand on the casting and (more slowly) the riser
  const id = 'mdc' + Math.random().toString(36).slice(2, 8), tmax = Math.max(c.tc, c.tr), crust = (x, y, w, h, frac) => { const r = rect(x, y, w, h, 'none', { s: SOLID, sw: still ? Math.min(w, h) * 0.6 * frac : 0 });
    if (!still) r.append(sv('animate', { attributeName: 'stroke-width', values: `0;${Math.min(w, h)};${Math.min(w, h)};0`, keyTimes: `0;${(0.9 * frac).toFixed(3)};0.97;1`, dur: '7s', repeatCount: 'indefinite' })); return r; };
  k.push(sv('defs', {}, sv('clipPath', { id }, sv('path', { d: cav }))), sv('g', { 'clip-path': `url(#${id})` }, crust(cx0, PL, cw, ch, c.tc / tmax), crust(rx, PL - rh, rd, rh + 2, c.tr / tmax), crust(76, YT, 12, r2 - YT, 0.25), crust(76, r1, cx0 - 76, r2 - r1, 0.2)));
  // metal pouring in, then the riser feeding the shrinking casting
  k.push(...MO.dots(`M84 6 L84 34`, { n: 3, dur: 0.9, r: 2.4, c: '#ffd0a0' }), ...MO.dots(`M${rx + rd / 2} ${PL - rh / 2} L${rx + rd / 2} ${PL + ch / 2} L${cx0 + 8} ${PL + ch / 2}`, { n: 3, dur: 3, r: 2, c: '#fff1c8' }), ...MO.dots(`M${rx + rd / 2} ${PL - rh / 2} L${rx + rd / 2} ${PL + ch / 2} L${cx0 + cw - 8} ${PL + ch / 2}`, { n: 3, dur: 3, r: 2, c: '#fff1c8' }));
  // names
  k.push(T(X0 + 6, YT + 14, 'cope', { a: 'start', s: 10, c: C.INK, h: 1 }), T(X0 + 6, YB - 8, 'drag', { a: 'start', s: 10, c: C.INK, h: 1 }), T(X1 - 4, PL - 5, 'parting line', { a: 'end', s: 9.5, c: C.AMBER, h: 1 }));
  k.push(...lead(102, 34, 118, 34, 'pouring basin'), ...lead(88, 100, 108, 100, 'sprue', { h: 1 }), ...lead(118, r2, 70, 218, 'runner, gate', { a: 'start' }));
  k.push(...lead(rx + rd, PL - rh / 2, rx + rd + 26, PL - rh / 2, `riser Ø${fmt(c.D, 0)} × ${fmt(c.H, 0)}`, { h: 1 }), ...lead(cx0 + cw * 0.7, PL + ch, Math.max(250, cx0 + cw * 0.7), 214, `casting ${s.L} × ${s.W} × ${s.T} mm`, { a: 'middle' }));
  k.push(...results(452, 40, [['casting freezes', tfmt(c.tc)], ['riser freezes', tfmt(c.tr), c.tr >= c.tc * 1.3 ? C.GREEN : C.AMBER], ['riser Ø', `${fmt(c.D, 0)} mm`], ['casting yield', `${fmt(c.yieldPct, 0)}%`]], 15));
  k.push(ii(cx0 + 10, PL + Math.min(ch, 30) / 2, 'mdmod'), ii(rx + rd / 2, PL - rh - 12, 'mdriser'), ii(cx0 + cw - 12, PL + ch + 12, 'mdsolid'));
  return mk(600, 232, 'Casting in a sand mould with a riser', k);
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
