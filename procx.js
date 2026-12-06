/* Heat › Fluids & process › Process engineering: mass and energy balances you meet on a shop floor: mixing two streams
   (or blending two stocks to a target strength), drying or evaporating (water to remove and the heat it takes),
   reaction exotherm and thermal runaway of a curing resin (Semenov), and dilution ventilation for solvent vapour. */
(() => {
'use strict';
const { el, sv, fmt } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox } = U;
const { C, T, ln, arrow, rect, path, mk, figBox, title, h4, grid, col, table, list, results, presetRow, frame } = window.CMS.fk;
const MO = window.CMS.mo, ii = (...a) => U.ii(...a);
const $ = s => document.querySelector(s);
const R = 8.314;

U.infoDefs({
  pxbal: { t: 'Mass balance', d: 'What goes in comes out (or builds up): total mass, and each component on its own.', use: 'Write it for the total and for one component, and you can solve two unknowns. Check every answer adds back up.' },
  pxmix: { t: 'Mixing temperature', d: 'An energy balance: the mixture temperature is the heat-capacity-weighted average of the streams.', use: 'Ignores heat of mixing: strong acids, caustic and some solvents get hot when diluted. Always add acid to water, slowly.' },
  pxlever: { t: 'Blending rule (lever rule)', d: 'The fraction of stock A in the blend is (target − B) ÷ (A − B).', use: 'Works for any property that blends by mass: concentration, solids content. Dilution is the case where B is pure water.' },
  pxevap: { t: 'Water removed', d: 'The solids pass through; only the water leaves. Water out = feed × (1 − solids in ÷ solids out).', use: 'Going from 90% to 95% solids removes less water than you might think; going from 20% to 50% removes most of it.' },
  pxlat: { t: 'Latent heat', d: 'The energy to turn water into vapour: about 2260 kJ/kg at 100 °C, more than five times the heat to warm it from cold to boiling.', use: 'This is why drying is expensive. Remove water mechanically (press, spin, drain) before you evaporate it.' },
  pxgen: { t: 'Heat generated', d: 'The reaction gives off heat at a rate that rises exponentially with temperature (Arrhenius).', use: 'Roughly doubles every 10 °C. The curve is steepest when the mix is hot and unreacted.' },
  pxrem: { t: 'Heat removed', d: 'Heat lost to the surroundings, rising in a straight line with the temperature difference: hA (T − T∞).', use: 'A big mass in a compact pot has little area for its volume, so this line is shallow.' },
  pxrun: { t: 'Thermal runaway', d: 'If the heat-generation curve stays above the heat-removal line, nothing stops the temperature climbing (Semenov).', use: 'A mixed pot of epoxy can smoke, crack and give off fumes. Mix small batches, pour out into a thin layer, cool the pot.' },
  pxvap: { t: 'Solvent vapour', d: 'Evaporating solvent spreads through the room air. Fresh air dilutes it.', use: 'Dilution suits low-toxicity solvents used in small amounts spread over a room. For anything else, extract at the source (LEV).' },
  pxwel: { t: 'Workplace exposure limit', d: 'The airborne concentration you may be exposed to averaged over 8 hours (UK EH40 WEL).', use: 'Aim well below it. Also keep the vapour below 25% of the lower explosive limit anywhere it can reach a spark.' },
});

// ---------- mixing and blending ----------
const MPRE = {
  mix: { name: 'Mix two streams (find the outlet)', mode: 'mix' },
  blend: { name: 'Blend to a target (find the amounts)', mode: 'blend' },
};
function mixCalc(s) {
  if (s.mode === 'blend') {
    const fa = (s.ct - s.cb) / (s.ca - s.cb), ok = isFinite(fa) && fa >= 0 && fa <= 1;
    return { mode: 'blend', fa, ok, ma: fa * s.M, mb: (1 - fa) * s.M, c: s.ct, solute: s.M * s.ct / 100 };
  }
  const m = s.ma + s.mb, c = (s.ma * s.ca + s.mb * s.cb) / m, Cp = s.ma * s.cpa + s.mb * s.cpb, Tm = (s.ma * s.cpa * s.ta + s.mb * s.cpb * s.tb) / Cp;
  return { mode: 'mix', m, c, Tm, fa: s.ma / m, solute: m * c / 100, ok: m > 0 };
}
function mixSvg(s, c) {
  const blend = c.mode === 'blend', k = [title(16, 18, blend ? 'Two stocks blended to the target strength' : 'Two streams mixed in a tank')];
  const tint = v => `rgba(228,138,60,${(0.35 + 0.6 * Math.min(1, Math.max(0, v) / Math.max(s.ca, s.cb, s.ct || 0, 1))).toFixed(2)})`;
  const ma = blend ? c.ma : s.ma, mb = blend ? c.mb : s.mb, tot = ma + mb || 1, sa = 6 / Math.max(0.3, ma / tot * 2), sb = 6 / Math.max(0.3, mb / tot * 2);
  k.push(...MO.pipe('M30 56 L150 56 L150 84', tint(s.ca), { w: 9, speed: 30 / sa }), ...MO.pipe('M330 56 L230 56 L230 84', tint(s.cb), { w: 9, speed: 30 / sb }));
  k.push(T(30, 44, `A  ${fmt(ma, 1)} kg${blend ? '' : '/h'} at ${fmt(s.ca, 1)}%`, { a: 'start', s: 10, c: C.INK }), T(330, 44, `B  ${fmt(mb, 1)} kg${blend ? '' : '/h'} at ${fmt(s.cb, 1)}%`, { a: 'end', s: 10, c: C.INK }));
  k.push(path('M130 84 L130 168 Q130 178 140 178 L240 178 Q250 178 250 168 L250 84', { c: '#8d97a6', w: 2.2, f: 'none' }), rect(132, 104, 116, 72, tint(c.c)));
  const sh = sv('g', {}, ln(190, 74, 190, 150, { c: '#b9c6d6', w: 2.4 }), MO.rotor(190, 150, 16, '#b9c6d6', { blades: 3, dur: 1.4 })); k.push(sh, rect(180, 66, 20, 10, '#56657c'), rect(172, 40, 36, 26, '#3f4b5e', { s: '#9aa6b8', sw: 1, rx: 3 }), ...[0, 1, 2, 3].map(i => ln(178 + i * 8, 42, 178 + i * 8, 64, { c: '#1d232c', w: 1.2 })), rect(136, 108, 4, 60, '#7e8a9c'), rect(240, 108, 4, 60, '#7e8a9c'), T(168, 56, 'motor', { a: 'end', s: 9.5, c: C.INK }));
  k.push(...MO.pipe('M250 166 L300 166 L300 186 L360 186', tint(c.c), { w: 9, speed: 30 }));
  k.push(T(366, 190, blend ? `${fmt(s.M, 1)} kg at ${fmt(c.c, 1)}%` : `${fmt(c.m, 1)} kg/h at ${fmt(c.c, 2)}%, ${fmt(c.Tm, 1)} °C`, { a: 'start', s: 10, c: C.INK, w: 600 }));
  k.push(...results(450, 40, blend ? [['stock A', `${fmt(c.ma, 2)} kg`, c.ok ? C.INK : C.RED], ['stock B', `${fmt(c.mb, 2)} kg`, c.ok ? C.INK : C.RED], ['A in the blend', `${fmt(c.fa * 100, 1)}%`]] : [['outlet', `${fmt(c.m, 1)} kg/h`], ['strength', `${fmt(c.c, 2)}%`], ['temperature', `${fmt(c.Tm, 1)} °C`]], 15));
  k.push(ii(260, 120, 'pxbal'), blend ? ii(116, 120, 'pxlever') : ii(116, 120, 'pxmix'));
  return mk(600, 200, 'Mixing tank', k);
}
function mixCard() {
  const st = state('heat.pxmix', { preset: 'mix', mode: 'mix', ma: 200, ca: 30, ta: 60, cpa: 3.6, mb: 300, cb: 0, tb: 15, cpb: 4.18, ct: 10, M: 50 });
  const I = { ma: num(st.ma, { min: 0 }), ca: num(st.ca, { min: 0, max: 100 }), ta: num(st.ta), cpa: num(st.cpa, { min: 0.1, step: 0.1 }), mb: num(st.mb, { min: 0 }), cb: num(st.cb, { min: 0, max: 100 }), tb: num(st.tb), cpb: num(st.cpb, { min: 0.1, step: 0.1 }), ct: num(st.ct, { min: 0, max: 100 }), M: num(st.M, { min: 0.001 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = mixCalc(st), blend = st.mode === 'blend';
    ctl.replaceChildren(controls(...(blend ? [field('Stock A strength (%)', I.ca), field('Stock B strength (%)', I.cb, '0 for water'), field('Target strength (%)', I.ct), field('Batch wanted (kg)', I.M)]
      : [field('Stream A (kg/h)', I.ma), field('A strength (% by mass)', I.ca), field('A temperature (°C)', I.ta), field('A specific heat (kJ/kg·K)', I.cpa), field('Stream B (kg/h)', I.mb), field('B strength (%)', I.cb), field('B temperature (°C)', I.tb), field('B specific heat (kJ/kg·K)', I.cpb, 'water 4.18')])));
    out.replaceChildren(blend ? tiles(tile('Stock A', fmt(c.ma, 2), 'kg', `${fmt(c.fa * 100, 1)}% of the batch`), tile('Stock B', fmt(c.mb, 2), 'kg', `${fmt((1 - c.fa) * 100, 1)}%`), tile('Active in the batch', fmt(c.solute, 2), 'kg', 'same from either stock'))
      : tiles(tile('Outlet flow', fmt(c.m, 1), 'kg/h', 'total in = total out'), tile('Outlet strength', fmt(c.c, 2), '%', `${fmt(c.solute, 1)} kg/h of the active part`), tile('Outlet temperature', fmt(c.Tm, 1), '°C', 'heat-capacity weighted')),
      blend && !c.ok ? verdict('The target must lie between the two stock strengths: no blend of these can reach it.', 'bad') : null,
      note('Strengths by mass. For volumes, convert with each liquid\'s density first: volumes of different liquids do not simply add (alcohol and water shrink when mixed).'));
    fig.replaceChildren(mixSvg(st, c));
    const fs = Array.from({ length: 41 }, (_, i) => i / 40);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Blend strength', pts: fs.map(f => [f * 100, f * st.ca + (1 - f) * st.cb]) }], { xlab: 'Share of A in the mix (% by mass)', ylab: 'Strength (%)', unit: '%', ylo: 0, H: 170, hlines: blend ? [{ y: st.ct, label: 'target', color: C.AMBER }] : [], points: c.ok ? [{ x: c.fa * 100, y: c.c, label: blend ? 'blend' : 'outlet' }] : [] }) || '');
  }
  bind('heat.pxmix', st, I, render); render();
  return card('Mixing and blending', 'mass and energy balance of two streams, or the amounts for a target strength', presetRow('heat.pxmix', st, I, MPRE, render, 'Question (forward or backward)'), ctl, fig, out, ch.node, leg,
    note('Component balance: m₁c₁ + m₂c₂ = (m₁ + m₂)c. Energy balance with constant specific heats and no heat of mixing or losses.'));
}

// ---------- drying and evaporation ----------
function dryCalc(s) {
  const solids = s.F * s.xi / 100, P = solids / (s.xo / 100), W = s.F - P, cpF = s.cp, sens = s.F * cpF * (s.Tb - s.T0), lat = W * s.hfg;
  const Q = (sens + lat) / 3600 / (s.eff / 100); // kW
  return { solids, P, W, sens: sens / 3600, lat: lat / 3600, Q, perKg: W > 0 ? Q * 3600 / W : NaN, cost: Q * s.price, ok: s.xo > s.xi };
}
function drySvg(s, c) {
  const k = [title(16, 18, 'Mass balance around a dryer: the solids pass through')];
  k.push(rect(150, 70, 130, 80, '#3a4556', { s: '#8d97a6', sw: 2 }), T(215, 104, s.kind === 'evap' ? 'evaporator' : 'dryer', { s: 11, c: C.INK, w: 600 }), T(215, 120, `${fmt(c.Q, 1)} kW in`, { s: 10, c: C.AMBER }));
  k.push(...MO.waves(170, 160, 260, 160, 4, -90, { len: 14, c: C.AMBER, op: 0.8 }));
  k.push(...MO.pipe('M30 110 L150 110', '#9a7a4a', { w: 10, speed: 20 }), ...MO.pipe('M280 110 L400 110', '#c9a64a', { w: 10, speed: 20 * c.P / s.F }));
  for (let i = 0; i < 3; i++) k.push(...MO.dots(`M${190 + i * 25} 68 Q${200 + i * 25} 50 ${195 + i * 25} 30`, { n: 2, dur: 2.2 + i * 0.3, r: 2.2, c: '#cfe3ff', off: i * 0.5 }));
  k.push(T(30, 98, `feed ${fmt(s.F, 0)} kg/h`, { a: 'start', s: 10, c: C.INK }), T(30, 132, `${fmt(s.xi, 0)}% solids`, { a: 'start', s: 9.5 }), T(400, 98, `product ${fmt(c.P, 1)} kg/h`, { a: 'end', s: 10, c: C.INK }), T(400, 132, `${fmt(s.xo, 0)}% solids`, { a: 'end', s: 9.5 }));
  k.push(T(290, 40, `water vapour ${fmt(c.W, 1)} kg/h`, { a: 'start', s: 10, c: '#cfe3ff' }));
  k.push(...results(450, 40, [['water removed', `${fmt(c.W, 1)} kg/h`], ['heat', `${fmt(c.Q, 1)} kW`], ['per kg water', `${fmt(c.perKg / 1000, 2)} MJ`], ['cost per hour', `${fmt(c.cost, 2)}`]], 15));
  k.push(ii(292, 64, 'pxevap'), ii(146, 156, 'pxlat'), ii(70, 148, 'pxbal'));
  return mk(600, 186, 'Dryer balance', k);
}
function dryCard() {
  const st = state('heat.pxdry', { kind: 'dry', F: 500, xi: 40, xo: 90, T0: 15, Tb: 100, cp: 2.8, hfg: 2260, eff: 60, price: 0.07 });
  const I = { kind: sel(st.kind, [['dry', 'Dryer'], ['evap', 'Evaporator']]), F: num(st.F, { min: 0.01 }), xi: num(st.xi, { min: 0.1, max: 99.9 }), xo: num(st.xo, { min: 0.1, max: 100 }), T0: num(st.T0), Tb: num(st.Tb), cp: num(st.cp, { min: 0.1, step: 0.1 }), hfg: num(st.hfg, { min: 1 }), eff: num(st.eff, { min: 5, max: 100 }), price: num(st.price, { min: 0, step: 0.01 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = dryCalc(st);
    ctl.replaceChildren(controls(field('Unit', I.kind), field('Feed (kg/h)', I.F), field('Solids in (%)', I.xi), field('Solids out (%)', I.xo), field('Feed temperature (°C)', I.T0), field('Boiling or drying (°C)', I.Tb), field('Feed specific heat (kJ/kg·K)', I.cp), field('Latent heat (kJ/kg)', I.hfg, 'water 2260 at 100 °C'), field('Thermal efficiency (%)', I.eff, 'dryers 40–70, evaporators higher'), field('Energy price (per kWh)', I.price)));
    if (!c.ok) { out.replaceChildren(verdict('Solids out must be higher than solids in.', 'warn')); fig.replaceChildren(); leg.replaceChildren(); return; }
    out.replaceChildren(tiles(tile('Water removed', fmt(c.W, 1), 'kg/h', `${fmt(c.W / st.F * 100, 0)}% of the feed`), tile('Product', fmt(c.P, 1), 'kg/h', `${fmt(c.solids, 1)} kg/h of solids`), tile('Heat input', fmt(c.Q, 1), 'kW', `latent ${fmt(c.lat / (c.lat + c.sens) * 100, 0)}% of the useful heat`), tile('Energy per kg water', fmt(c.perKg / 1000, 2), 'MJ', 'ideal is about 2.6'), tile('Running cost', fmt(c.cost, 2), '/h', `${fmt(c.cost * 8, 0)} per 8 h shift`)),
      note('A single-effect evaporator uses about 1.1 kg of steam per kg of water; multiple effects or vapour recompression cut that to 0.5 down to 0.05. Mechanical dewatering first is always cheaper.'));
    fig.replaceChildren(drySvg(st, c));
    const xs = Array.from({ length: 40 }, (_, i) => st.xi + 0.5 + i * (99 - st.xi) / 39);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Water removed', pts: xs.map(x => [x, st.F * (1 - st.xi / x)]) }], { xlab: 'Solids out (%)', ylab: 'Water removed (kg/h)', unit: 'kg/h', ylo: 0, H: 170, points: [{ x: st.xo, y: c.W, label: 'you' }] }) || '');
  }
  bind('heat.pxdry', st, I, render); render();
  return card('Drying and evaporating', 'water to remove, heat and running cost', ctl, fig, out, ch.node, leg,
    note('Solids balance: F·x_in = P·x_out; water removed W = F − P. Heat: warm the whole feed to the boiling or drying temperature, then evaporate W, divided by the thermal efficiency (losses, exhaust air).'));
}

// ---------- exotherm and runaway ----------
const XPRE = {
  pot: { name: 'Mixed in a pot', geo: 'pot' },
  layer: { name: 'Spread as a laminate on a tool', geo: 'layer' },
};
function exoCalc(s) {
  // autocatalytic cure: dα/dt = k(α + ε)(1 − α), slow at first like a real resin; k set so a thin film (no self-heating) is half cured at the gel time
  const EPS = 0.02, m = s.m, V = m / s.rho / 1000, k0 = Math.log((0.5 + EPS) / (EPS * 0.5)) / ((1 + EPS) * s.th * 60), Tr = s.Tref + 273.15, Ea = s.Ea * 1000;
  let A, hA;
  if (s.geo === 'layer') { A = V / (s.t / 1000); hA = A * (s.h + s.htool); }
  else { const D = Math.cbrt(4 * V / Math.PI); A = Math.PI * D * D + Math.PI * D * D / 4; hA = A * s.h; } // pot H = D: side + top + bottom (base on the bench counts as air-ish)
  const kAt = T => k0 * Math.exp(-Ea / R * (1 / (T + 273.15) - 1 / Tr));
  const Qg = T => m * 1000 * s.dH * kAt(T) * (0.5 + EPS) * 0.5, Qr = T => hA * (T - s.Ta), dTad = s.dH / s.cp;
  // simulate dT/dt and conversion
  const sim = mass => {
    const sc = mass / m, hAm = s.geo === 'layer' ? hA * sc : hA * sc ** (2 / 3), pts = [[0, s.Ta]]; let T = s.Ta, a = 0, t = 0, Tmax = T, tmax = 0; const tend = s.th * 60 * 8;
    while (t < tend && a < 0.995) {
      const kk = kAt(T), r = kk * (a + EPS) * (1 - a), dt = Math.min(5, 0.01 / kk, 0.5 * mass * 1000 * s.cp / Math.max(hAm, 1e-6));
      a += r * dt; T += (mass * 1000 * s.dH * r - hAm * (T - s.Ta)) / (mass * 1000 * s.cp) * dt; t += dt;
      if (T > Tmax) { Tmax = T; tmax = t; }
      if (t - pts[pts.length - 1][0] * 60 > tend / 300) pts.push([t / 60, T]);
    }
    pts.push([t / 60, T]); return { pts, Tmax, tmax: tmax / 60 };
  };
  // Semenov: is there a stable crossing below the adiabatic limit?
  let stable = NaN; for (let T = s.Ta; T < s.Ta + dTad; T += 0.25) if (Qg(T) <= Qr(T)) { stable = T; break; }
  return { V, A, hA, kAt, Qg, Qr, dTad, sim, stable, run: !isFinite(stable), base: sim(m) };
}
function exoSvg(s, c) {
  const k = [title(16, 18, 'Heat made by the reaction against heat lost (Semenov)')];
  const hot = Math.min(1, (c.base.Tmax - s.Ta) / 120), col = `rgb(${200 + 55 * hot | 0},${170 - 110 * hot | 0},${80 - 50 * hot | 0})`;
  if (s.geo === 'layer') { k.push(rect(26, 140, 120, 12, '#56657c', { s: C.STEEL }), rect(26, 134, 120, 6, col), T(86, 166, `laminate ${s.t} mm on a tool`, { s: 9.5 })); k.push(...MO.waves(40, 126, 132, 126, 4, -90, { len: 14, c: C.HOT || '#ff8a5c', op: 0.8 })); }
  else { k.push(path('M50 70 L56 150 L116 150 L122 70', { c: '#8d97a6', w: 2, f: 'none' }), path('M53 96 L56 148 L116 148 L119 96 Z', { f: col, c: 'none' }), T(86, 166, `${fmt(s.m, 2)} kg in a pot`, { s: 9.5 })); k.push(...MO.waves(60, 62, 112, 62, 3, -90, { len: 16, c: '#ff8a5c', op: 0.8 }), ...MO.waves(130, 100, 130, 140, 2, 0, { len: 14, c: '#ff8a5c', op: 0.7 })); }
  // Semenov plot
  const T0 = s.Ta, T1 = s.Ta + Math.min(c.dTad, 160), qmax = Math.max(c.Qr(T1), c.Qg(T0) * 4, 1), Tts = Array.from({ length: 50 }, (_, i) => T0 + i / 49 * (T1 - T0));
  const F = frame(200, 34, 200, 128, [T0, T1], [0, qmax], { xl: 'Temperature (°C)', yl: 'W' });
  k.push(...F.k);
  const cl = (v) => Math.min(qmax, v), dG = Tts.map((T, i) => `${i ? 'L' : 'M'}${F.X(T).toFixed(1)} ${F.Y(cl(c.Qg(T))).toFixed(1)}`).join(' ');
  const T2 = Math.min(T1, s.Ta + qmax / c.hA);
  k.push(path(dG, { c: '#ff8a5c', w: 2 }), ln(F.X(T0), F.Y(0), F.X(T2), F.Y(c.Qr(T2)), { c: C.BLUE, w: 2 }));
  const Tm = (T0 + T2) / 2;
  k.push(T(F.X(T0) + 6, F.Y(qmax * 0.9), 'made (fastest stage)', { a: 'start', s: 9.5, c: '#ff8a5c' }), T(F.X(Tm) + 6, F.Y(c.Qr(Tm)) + 14, 'lost', { a: 'start', s: 9.5, c: C.BLUE }));
  if (!c.run) k.push(MO.pulse(sv('circle', { cx: F.X(c.stable), cy: F.Y(Math.min(qmax, c.Qr(c.stable))), r: 4.5, fill: C.GREEN }), 1.6));
  k.push(...results(450, 40, [['peak', `${fmt(c.base.Tmax, 0)} °C`, c.base.Tmax - s.Ta > 60 ? C.RED : c.base.Tmax - s.Ta > 25 ? C.AMBER : C.GREEN], ['at', `${fmt(c.base.tmax, 0)} min`], ['adiabatic rise', `${fmt(c.dTad, 0)} K`], ['verdict', c.run ? 'runs away' : 'stable', c.run ? C.RED : C.GREEN]], 15));
  k.push(ii(F.X(T0) + 118, F.Y(qmax * 0.9) - 4, 'pxgen'), ii(F.X(Tm) + 36, F.Y(c.Qr(Tm)) + 10, 'pxrem'), ii(160, 50, 'pxrun'));
  return mk(600, 196, 'Exotherm', k);
}
function exoCard() {
  const st = state('heat.pxexo', { preset: 'pot', geo: 'pot', m: 0.5, rho: 1.15, dH: 450, cp: 1.8, Ea: 60, th: 120, Tref: 25, Ta: 22, h: 10, t: 3, htool: 100 });
  const I = { m: num(st.m, { min: 0.001, step: 0.05 }), rho: num(st.rho, { min: 0.1, step: 0.05 }), dH: num(st.dH, { min: 1 }), cp: num(st.cp, { min: 0.1, step: 0.1 }), Ea: num(st.Ea, { min: 10 }), th: num(st.th, { min: 0.5 }), Tref: num(st.Tref), Ta: num(st.Ta), h: num(st.h, { min: 0.5 }), t: num(st.t, { min: 0.1, step: 0.5 }), htool: num(st.htool, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = exoCalc(st), layer = st.geo === 'layer';
    ctl.replaceChildren(controls(field('Mass mixed (kg)', I.m), field('Density (g/cm³)', I.rho), field('Heat of reaction (J/g)', I.dH, 'epoxy 300–500, polyester 300–350'), field('Specific heat (J/g·K)', I.cp), field('Activation energy (kJ/mol)', I.Ea, '50–70 typical'), field('Thin-film gel time (min)', I.th, 'at the reference temperature; often 2–4 × the 100 g pot life'), field('Reference temperature (°C)', I.Tref), field('Room (°C)', I.Ta),
      field('Air-side h (W/m²·K)', I.h, 'still air 5–10, fan 20–40'), ...(layer ? [field('Laminate thickness (mm)', I.t), field('Into the tool, h (W/m²·K)', I.htool, 'metal tool in good contact 50–200, foam or wood 2–5')] : [])));
    out.replaceChildren(tiles(tile('Peak temperature', fmt(c.base.Tmax, 0), '°C', `after ${fmt(c.base.tmax, 0)} min`), tile('Adiabatic rise', fmt(c.dTad, 0), 'K', 'if no heat escaped'), tile('Heat at room temperature', fmt(c.Qg(st.Ta), 1), 'W', `loss ${fmt(c.hA, 2)} W/K from ${fmt(c.A * 1e4, 0)} cm²`), tile('Behaviour', c.run ? 'Runs away' : 'Stable', '', c.run ? 'heat made beats heat lost' : `settles near ${fmt(c.stable, 0)} °C before it cures`)),
      c.base.Tmax > st.Ta + 80 ? verdict('Severe exotherm: the mix can smoke, foam, crack and give off harmful vapour. Mix smaller batches, pour out into a shallow tray, or use a slower hardener.', 'bad') : c.base.Tmax > st.Ta + 30 ? verdict('Noticeable exotherm: the pot life will be much shorter than the data sheet\'s small-mass figure.', 'warn') : verdict('Mild: the mass and shape lose heat fast enough.', 'good'),
      note('Pot life on data sheets is measured on a stated mass, often 100 g: a larger mass in a pot gels sooner because it heats itself. Thick laminate sections (over about 10 mm in one go) can exotherm on the tool too.'));
    fig.replaceChildren(exoSvg(st, c));
    const series = [{ label: `${fmt(st.m, 2)} kg`, pts: c.base.pts }, { label: `${fmt(st.m / 4, 2)} kg`, dash: '5 4', pts: c.sim(st.m / 4).pts }, { label: `${fmt(st.m * 4, 2)} kg`, dash: '2 3', pts: c.sim(st.m * 4).pts }];
    const tmx = Math.min(st.th * 3, Math.max(...series.map(s => s.pts[s.pts.length - 1][0])));
    series.forEach(s => { s.pts = s.pts.filter(p => p[0] <= tmx); });
    leg.replaceChildren(lineChart(ch.svg, series, { xlab: 'Time after mixing (min)', ylab: 'Temperature (°C)', unit: '°C', H: 180, points: [{ x: c.base.tmax, y: c.base.Tmax, label: 'peak' }] }) || '');
  }
  bind('heat.pxexo', st, I, render); render();
  return card('Reaction exotherm and runaway', 'how hot a curing mix gets, and why mass and shape matter', presetRow('heat.pxexo', st, I, XPRE, render, 'Shape (changes how heat escapes)'), ctl, fig, out, ch.node, leg,
    note('Lumped model: autocatalytic cure dα/dt = k(α + 0.02)(1 − α) with an Arrhenius rate, k set so a thin film is half cured at the gel time; Semenov curve at the fastest stage; uniform temperature in the mass, so a large pot\'s centre runs hotter than shown. For comparison, not for a safety case: test the real batch size.'));
}

// ---------- dilution ventilation ----------
// solvent: name, molar mass (g/mol), UK WEL 8-h TWA (ppm), lower explosive limit (% v/v)
const SOLV = { acetone: ['Acetone', 58.1, 500, 2.5], ipa: ['Isopropanol (IPA)', 60.1, 400, 2.0], ethanol: ['Ethanol', 46.1, 1000, 3.3], mek: ['MEK (butanone)', 72.1, 200, 1.4], styrene: ['Styrene', 104.2, 100, 0.9], toluene: ['Toluene', 92.1, 50, 1.1], xylene: ['Xylene', 106.2, 50, 1.0] };
const ppm2mg = (ppm, M) => ppm * M / 24.45;
function ventCalc(s) {
  const [name, M, wel, lel] = SOLV[s.sol] || SOLV.acetone, G = s.use * 1e6 / 3600 * (s.evap / 100); // mg/s
  const Cw = ppm2mg(wel, M) * s.target / 100, Cl = ppm2mg(lel * 1e4, M) * 0.25;
  const Qw = s.K * G / Cw, Ql = s.K * G / Cl, Q = Math.max(Qw, Ql), ach = Q * 3600 / s.Vr;
  const Css = s.Qin > 0 ? s.K * G / (s.Qin / 3600) : Infinity, ppmSS = Css * 24.45 / M, tau = s.Qin > 0 ? s.Vr / (s.Qin / 3600) : Infinity;
  return { name, M, wel, lel, G, Cw, Cl, Qw, Ql, Q, ach, Css, ppmSS, tau, welMg: ppm2mg(wel, M), frac: ppmSS / wel };
}
function ventSvg(s, c) {
  const k = [title(16, 18, 'Fresh air dilutes the vapour from the work area')];
  const ok = c.frac <= 1, still = MO.still();
  k.push(rect(40, 40, 330, 140, '#1f2630', { s: '#6b7686', sw: 2 }), rect(140, 140, 120, 14, '#56657c', { s: C.STEEL }), T(200, 170, 'work with solvent', { s: 9.5 }));
  k.push(rect(36, 60, 8, 34, '#8fa3bb'), rect(366, 120, 8, 34, '#8fa3bb'), sv('circle', { cx: 390, cy: 137, r: 14, fill: '#2b2f36', stroke: C.STEEL }), MO.rotor(390, 137, 11, '#b9c6d6', { blades: 5, dur: 0.8 }));
  for (let i = 0; i < 3; i++) k.push(...MO.dots(`M44 ${68 + i * 10} Q200 ${70 + i * 18} 366 ${126 + i * 10}`, { n: 3, dur: 4 + i * 0.4, r: 2, c: '#cfe3ff', off: i * 0.8 }));
  const cloud = sv('g', {}); for (let i = 0; i < 9; i++) cloud.append(sv('circle', { cx: 170 + (i * 37) % 70, cy: 112 + (i * 23) % 24, r: 7 + (i % 3) * 3, fill: ok ? '#9ad08a' : '#e7a04a', 'fill-opacity': 0.22 }));
  if (!still) MO.sway(cloud, 14, -6, 4); k.push(cloud);
  k.push(T(44, 54, `fresh air ${fmt(s.Qin, 0)} m³/h`, { a: 'start', s: 10, c: '#cfe3ff' }), T(366, 112, 'exhaust', { a: 'end', s: 9.5 }));
  k.push(...results(440, 40, [['needed', `${fmt(c.Q * 3600, 0)} m³/h`], ['air changes', `${fmt(c.ach, 1)} /h`], ['with your air', `${fmt(c.ppmSS, 0)} ppm`, ok ? C.GREEN : C.RED], ['limit (WEL)', `${c.wel} ppm`]], 15));
  k.push(ii(250, 104, 'pxvap'), ii(410, 168, 'pxwel'));
  return mk(600, 190, 'Dilution ventilation', k);
}
function ventCard() {
  const st = state('heat.pxvent', { sol: 'acetone', use: 0.5, evap: 100, K: 3, target: 50, Vr: 300, Qin: 2000 });
  const I = { sol: sel(st.sol, Object.entries(SOLV).map(([k, v]) => [k, v[0]])), use: num(st.use, { min: 0, step: 0.05 }), evap: num(st.evap, { min: 0, max: 100 }), K: num(st.K, { min: 1, max: 10, step: 0.5 }), target: num(st.target, { min: 5, max: 100 }), Vr: num(st.Vr, { min: 1 }), Qin: num(st.Qin, { min: 0 }) };
  const ctl = el('div'), out = el('div'), fig = figBox(), ch = chartBox(), leg = el('div');
  function render() {
    const c = ventCalc(st);
    ctl.replaceChildren(controls(field('Solvent', I.sol), field('Used (kg/h)', I.use, 'averaged over the shift'), field('Share that evaporates (%)', I.evap, 'wipe solvent 100%, resin styrene 2–10%'), field('Mixing factor K', I.K, '1 ideal, 3 typical, up to 10 poor'), field('Aim for (% of the WEL)', I.target), field('Room volume (m³)', I.Vr), field('Fresh air you have (m³/h)', I.Qin)));
    out.replaceChildren(tiles(tile('Airflow needed', fmt(c.Q * 3600, 0), 'm³/h', `to stay at ${st.target}% of the WEL`), tile('Air changes', fmt(c.ach, 1), '/h', `in ${st.Vr} m³`), tile('With your air', fmt(c.ppmSS, 0), 'ppm', `${fmt(c.frac * 100, 0)}% of the ${c.wel} ppm WEL, long run`), tile('Fire margin', fmt(c.Ql * 3600, 0), 'm³/h', 'keeps under 25% of the LEL')),
      c.frac > 1 ? verdict('Above the exposure limit: add extraction at the source, reduce solvent use or switch to a less volatile, less toxic one.', 'bad') : c.frac > st.target / 100 ? verdict('Below the limit but above your aim: more air or less solvent.', 'warn') : verdict('Within your aim, assuming the air reaches the work area.', 'good'),
      st.sol === 'styrene' || st.sol === 'toluene' || st.sol === 'xylene' ? note(`${c.name} has a low limit: dilution alone rarely suits it. Extract at the source (see Fans, pumps & ducts › extraction hood).`) : null);
    fig.replaceChildren(ventSvg(st, c));
    const tend = Math.min(480, Math.max(30, 5 * c.tau / 60)), ts = Array.from({ length: 50 }, (_, i) => i / 49 * tend);
    leg.replaceChildren(lineChart(ch.svg, [{ label: 'Room concentration', pts: ts.map(t => [t, c.ppmSS * (1 - Math.exp(-t * 60 / c.tau))]) }], { xlab: 'Time from start of work (min)', ylab: 'Concentration (ppm)', unit: 'ppm', ylo: 0, H: 170, hlines: [{ y: c.wel, label: 'WEL', color: C.RED }, { y: c.wel * st.target / 100, label: 'aim', color: C.AMBER }] }) || '');
  }
  bind('heat.pxvent', st, I, render); render();
  return card('Solvent vapour: dilution ventilation', 'fresh air to keep below the exposure and fire limits', ctl, fig, out, ch.node, leg,
    note('Steady state with mixing factor K: Q = K·G ÷ C, with G the evaporation rate and C the allowed concentration (mg/m³ = ppm × molar mass ÷ 24.45 at 25 °C). WELs from UK EH40 (8-hour); check the current edition and the product\'s safety data sheet.'));
}

function refCard() {
  return card('Process engineering reference', 'balances, heats and limits',
    h4('Setting up a balance'),
    list(['Draw a box around the unit and every stream crossing it; give each a flow and composition.', 'In = out + accumulation (zero in steady state), for the total and for each component; energy likewise with enthalpies.', 'Pick a basis (100 kg of feed, or one hour) and convert to the real size at the end.', 'Count unknowns against independent equations before you start.']),
    h4('Useful values'),
    table(['Property', 'Value'], [['Water specific heat', '4.18 kJ/kg·K'], ['Water latent heat at 100 °C', '2257 kJ/kg'], ['Steam at 3 bar g: latent heat', '2133 kJ/kg'], ['Air specific heat', '1.005 kJ/kg·K'], ['Molar volume of gas at 25 °C, 1 atm', '24.45 L/mol'], ['Epoxy heat of cure', '300–500 J/g'], ['Polyester and vinyl ester heat of cure', '300–350 J/g']]),
    h4('Solvents'),
    table(['Solvent', 'Molar mass', 'WEL (ppm)', 'WEL (mg/m³)', 'LEL (%)'], Object.values(SOLV).map(v => [v[0], fmt(v[1], 1), v[2], fmt(ppm2mg(v[2], v[1]), 0), fmt(v[3], 1)])),
    note('WELs are UK EH40 8-hour values at the time of writing and change: check the current list and the safety data sheet.'));
}

$('#view-procx')?.replaceChildren(grid(col(mixCard(), exoCard()), col(dryCard(), ventCard(), refCard())));
window.CMS.procx = { mixCalc, dryCalc, exoCalc, ventCalc, SOLV };
})();
