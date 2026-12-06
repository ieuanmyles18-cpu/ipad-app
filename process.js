/* Composite process tools: cure cycle planner, heater blanket designer (Cure & heat tab) and laminate thickness,
   ply drops, bagging consumables and spring-in (Laminate tab). Thermal properties are typical handbook values;
   the cure and heat-up models are lumped first estimates. */
(() => {
const stepRange = window.CMS.ui.span;
'use strict';
const { el, sv, fmt, store } = window.CMS;
const U = window.CMS.ui, { tile, field, card, verdict, note, num, sel, controls, tiles, bind, state, lineChart, chartBox } = U;
const $ = s => document.querySelector(s);
const INK = 'var(--text-primary)', DIM = 'var(--text-secondary)';

// tool thermal properties: density g/cm³, specific heat J/kg·K, max °C (typical)
const TOOLS = [
  { id: 'cfrp', name: 'CFRP tool (epoxy)', rho: 1.55, cp: 1000, tmax: 180 },
  { id: 'gfrp', name: 'GFRP tool (epoxy)', rho: 1.9, cp: 900, tmax: 120 },
  { id: 'al', name: 'Aluminium 6082 / 5083', rho: 2.7, cp: 900, tmax: 200 },
  { id: 'steel', name: 'Tool steel P20', rho: 7.85, cp: 460, tmax: 400 },
  { id: 'invar', name: 'Invar 36', rho: 8.1, cp: 515, tmax: 300 },
  { id: 'ni', name: 'Electroformed nickel', rho: 8.9, cp: 445, tmax: 300 },
  { id: 'board', name: 'Epoxy tooling board (BE769 type)', rho: 0.75, cp: 1100, tmax: 180, est: true },
  { id: 'pu', name: 'PU modelling board', rho: 0.5, cp: 1500, tmax: 80, est: true },
  { id: 'graphite', name: 'Monolithic graphite', rho: 1.8, cp: 710, tmax: 400 },
];
const LAM = { rho: 1.55, cp: 1000 }; // cured carbon/epoxy laminate, typical
const H = { oven: 15, autoclave: 80, press: 400 }; // W/m²·K surface heat-transfer coefficient, typical

let PLIES = [], RESINS = [];
const ready = fetch('data/prepregs.json').then(r => r.json()).then(d => { PLIES = d.plies; RESINS = d.resinSystems; });
const topT = s => { const m = String(s || '').match(/\d+(\.\d+)?/g); return m ? +m[m.length - 1] : null; };

// =====================================================================
// Cure cycle planner
// =====================================================================
function cureCard() {
  const st = state('pr.cure', { preset: '', T0: 20, r1: 2, d1T: 0, d1t: 30, r2: 2, dT: 120, dt: 60, cool: 3, demould: 60, proc: 'oven', tool: 'cfrp', tt: 6, lt: 4, area: 1, tariff: 0.25 });
  const presets = RESINS.map((r, i) => [String(i), `${r.supplier} ${r.resin} · ${r.cureTemp_C || '?'} °C · ${r.process}`]).filter((_, i) => topT(RESINS[i].cureTemp_C));
  const ps = sel(st.preset, [['', 'Choose a resin system to preset the cure temperature…'], ...presets]);
  const I = { T0: num(st.T0), r1: num(st.r1, { min: 0.1 }), d1T: num(st.d1T, { min: 0 }), d1t: num(st.d1t, { min: 0 }), r2: num(st.r2, { min: 0.1 }), dT: num(st.dT), dt: num(st.dt, { min: 0 }),
    cool: num(st.cool, { min: 0.1 }), demould: num(st.demould), proc: sel(st.proc, [['oven', 'Oven (air)'], ['autoclave', 'Autoclave'], ['press', 'Heated press (contact)']]),
    tool: sel(st.tool, TOOLS.map(t => [t.id, t.name])), tt: num(st.tt, { min: 0.5 }), lt: num(st.lt, { min: 0.1 }), area: num(st.area, { min: 0.01 }), tariff: num(st.tariff, { min: 0 }) };
  const out = el('div'), ch = chartBox(), leg = el('div');
  ps.addEventListener('change', () => { const r = RESINS[+ps.value]; st.preset = ps.value; if (r) { st.dT = topT(r.cureTemp_C); I.dT.value = st.dT; } store.set('pr.cure', st); render(); });
  function render() {
    const tool = TOOLS.find(t => t.id === st.tool), h = H[st.proc];
    const tauT = tool.rho * 1000 * tool.cp * (st.tt / 1000) / (st.proc === 'press' ? h : 2 * h) / 60; // min, heated both faces (press: contact one face)
    const tauP = LAM.rho * 1000 * LAM.cp * (st.lt / 1000) / (h + 40) / 60;
    // programmed air profile
    const seg = []; let t = 0, T = st.T0;
    const ramp = (to, rate) => { const d = Math.abs(to - T) / rate; seg.push([t, T, t + d, to]); t += d; T = to; };
    const hold = d => { seg.push([t, T, t + d, T]); t += d; };
    if (st.d1T > st.T0) { ramp(st.d1T, st.r1); hold(st.d1t); }
    ramp(st.dT, st.d1T > st.T0 ? st.r2 : st.r1); const dwellStart = t; hold(st.dt); const dwellEnd = t;
    ramp(st.demould, st.cool);
    const air = x => { for (const [a, Ta, b, Tb] of seg) if (x <= b) return b === a ? Tb : Ta + (Tb - Ta) * (x - a) / (b - a); return st.demould; };
    // integrate tool and part (lumped first-order)
    const dt = Math.max(0.05, t / 1500), A = [], Tl = [], P = []; let Tt = st.T0, Tp = st.T0, atCure = 0, peakLag = 0, partReach = null, tEnd = t;
    for (const x of stepRange(0, t * 1.6, dt)) {
      const Ta = air(x);
      A.push([x, Ta]); Tl.push([x, Tt]); P.push([x, Tp]);
      if (x <= dwellEnd) peakLag = Math.max(peakLag, Ta - Tp);
      if (Tp >= st.dT - 5) { atCure += dt; if (partReach == null) partReach = x; }
      if (x > t && Tp <= st.demould + 1) { tEnd = x; break; }
      Tt += (Ta - Tt) / tauT * dt; Tp += ((Ta + Tt) / 2 - Tp) / tauP * dt;
    }
    const legend = lineChart(ch.svg, [{ pts: A, label: 'Programmed air / platen' }, { pts: Tl, label: 'Tool (estimate)', dash: '6 4' }, { pts: P, label: 'Part (estimate)' }],
      { xlab: 'Time (min)', ylab: 'Temperature (°C)', unit: '°C', marks: [{ x: dwellStart, label: 'dwell starts' }], hlines: tool.tmax < st.dT + 10 ? [{ y: tool.tmax, label: `tool max ${tool.tmax} °C` }] : [] });
    leg.replaceChildren(legend || '');
    const mTool = tool.rho * 1000 * st.area * st.tt / 1000, mLam = LAM.rho * 1000 * st.area * st.lt / 1000;
    const kwh = (mTool * tool.cp + mLam * LAM.cp) * (st.dT - st.T0) / 3.6e6;
    const short = st.dt - atCure;
    const v = [];
    if (tool.tmax < st.dT) v.push(verdict(`${tool.name} is typically limited to ${tool.tmax} °C: below the ${st.dT} °C cure.`, 'bad'));
    if (short > 2) v.push(verdict(`The part spends about ${fmt(atCure, 0)} min within 5 °C of ${st.dT} °C, ${fmt(short, 0)} min less than the programmed dwell. Extend the dwell, or control from a part thermocouple.`, 'bad'));
    else v.push(verdict(`The part reaches ${st.dT - 5} °C ${fmt(partReach - dwellStart, 0)} min after the air does and gets the full dwell.`, 'good'));
    if (st.lt > 25 || (st.lt > 10 && (st.r1 > 1 || st.r2 > 1) && !(st.d1T > st.T0))) v.push(verdict(`A ${fmt(st.lt)} mm laminate is thick enough to risk an exotherm: use a slow ramp with an intermediate dwell and follow the resin data sheet's guidance for thick sections.`, 'bad'));
    out.replaceChildren(tiles(tile('Cycle time', fmt(tEnd / 60, 1), 'h', `${fmt(tEnd, 0)} min to ${st.demould} °C demould`), tile('Programmed dwell', fmt(st.dt, 0), 'min', `at ${st.dT} °C`),
      tile('Tool lag', fmt(tauT * Math.max(st.r1, st.r2), 1), '°C', `time constant ${fmt(tauT, 0)} min`), tile('Largest air–part gap', fmt(peakLag, 0), '°C', 'during heat-up'),
      tile('Heat into tool + part', fmt(kwh, 2), 'kWh', `≈ ${fmt(kwh * st.tariff, 2)} at ${fmt(st.tariff, 2)}/kWh, not counting oven losses`), tile('Tool mass', fmt(mTool, 1), 'kg', `${fmt(st.area)} m² × ${fmt(st.tt)} mm`)), ...v);
  }
  bind('pr.cure', st, I, render);
  ready.then(() => { ps.replaceChildren(...sel(st.preset, [['', 'Choose a resin system to preset the cure temperature…'], ...RESINS.map((r, i) => [String(i), `${r.supplier} ${r.resin} · ${r.cureTemp_C || '?'} °C · ${r.process}`]).filter((_, i) => topT(RESINS[i].cureTemp_C))]).children); render(); });
  render();
  return card('Cure cycle planner', 'air, tool and part temperature', field('Resin system preset', ps),
    controls(field('Start (°C)', I.T0), field('Ramp 1 (°C/min)', I.r1), field('Intermediate dwell (°C)', I.d1T, '0 = none'), field('for (min)', I.d1t), field('Ramp 2 (°C/min)', I.r2),
      field('Cure dwell (°C)', I.dT), field('for (min)', I.dt), field('Cool rate (°C/min)', I.cool), field('Demould at (°C)', I.demould)),
    controls(field('Process', I.proc), field('Tool material', I.tool), field('Tool face thickness (mm)', I.tt), field('Laminate thickness (mm)', I.lt), field('Tool area (m²)', I.area), field('Tariff (per kWh)', I.tariff)),
    ch.node, leg, out,
    note('Tool and part follow the air with first-order lags from the tool\'s thermal mass and a typical heat-transfer coefficient for the process (oven 15, autoclave 80, press 400 W/m²·K). It is a planning estimate: real lag depends on airflow, tool backing structure and position in the oven. Use part thermocouples to control the cure, and take the cure cycle from the resin data sheet.'));
}

// =====================================================================
// Heater blanket designer
// =====================================================================
const ELEM = { nicr: { name: 'NiCr 80/20', rho: 1.09, a: 0.00006 }, cuni: { name: 'CuNi44 (Constantan)', rho: 0.49, a: 0.00002 }, fecral: { name: 'FeCrAl', rho: 1.45, a: 0.00004 } };
function blanketCard() {
  const st = state('pr.blanket', { L: 1.2, W: 0.8, tool: 'cfrp', tt: 8, T: 120, Ta: 20, heat: 90, ins: 25, V: 230, Imax: 13, elem: 'nicr', d: 0.4, margin: 20 });
  const I = { L: num(st.L, { min: 0.05 }), W: num(st.W, { min: 0.05 }), tool: sel(st.tool, TOOLS.map(t => [t.id, t.name])), tt: num(st.tt, { min: 0.5 }), T: num(st.T), Ta: num(st.Ta), heat: num(st.heat, { min: 5 }),
    ins: num(st.ins, { min: 0 }), V: num(st.V, { min: 1 }), Imax: num(st.Imax, { min: 1 }), elem: sel(st.elem, Object.entries(ELEM).map(([k, e]) => [k, e.name])), d: num(st.d, { min: 0.05 }), margin: num(st.margin, { min: 0 }) };
  const out = el('div');
  let last = null;
  function render() {
    const tool = TOOLS.find(t => t.id === st.tool), A = st.L * st.W, dT = st.T - st.Ta, m = tool.rho * 1000 * A * st.tt / 1000;
    const qF = 10 * dT, qB = dT / (st.ins / 1000 / 0.04 + 1 / 10); // W/m²: bagged face to air, insulated back
    const hold = A * (qF + qB) * 1.1; // +10% edges
    const heat = m * tool.cp * dT / (st.heat * 60) + hold / 2;
    const P = Math.max(heat, hold) * (1 + st.margin / 100);
    const zones = Math.max(1, Math.ceil(P / (st.V * st.Imax))), Pz = P / zones, Iz = Pz / st.V;
    const e = ELEM[st.elem], Rz = st.V ** 2 / Pz / (1 + e.a * (st.T + 30 - 20)); // cold resistance, wire ~30 °C above tool
    const a = Math.PI / 4 * st.d ** 2, len = Rz / (e.rho / a), pitch = A / zones / len * 1000; // mm between runs
    const dens = P / A / 1e4;
    last = { V: st.V, P: Math.round(P), n: zones, area: A, T: st.T + 30, d: st.d, mat: st.elem === 'nicr' ? 'nicr8020' : st.elem === 'cuni' ? 'cuni44' : 'fecral-a1' };
    const v = [];
    if (dens > 0.8) v.push(verdict(`${fmt(dens, 2)} W/cm² is high for a silicone blanket (often 0.15–0.8 W/cm²): allow longer heat-up or check the blanket supplier's limit.`, 'bad'));
    if (pitch < 3 * st.d + 2) v.push(verdict(`Runs only ${fmt(pitch, 1)} mm apart: use a thinner wire or a higher-resistivity alloy.`, 'bad'));
    else if (pitch > 40) v.push(verdict(`Runs ${fmt(pitch, 0)} mm apart will heat unevenly: use a thicker wire or a lower-resistivity alloy (Constantan) to lengthen the element.`, 'bad'));
    if (tool.tmax < st.T) v.push(verdict(`${tool.name} is typically limited to ${tool.tmax} °C.`, 'bad'));
    out.replaceChildren(tiles(
      tile('Design power', fmt(P / 1000, 2), 'kW', `heat-up ${fmt(heat / 1000, 2)} kW · hold ${fmt(hold / 1000, 2)} kW · +${st.margin}%`),
      tile('Power density', fmt(dens, 3), 'W/cm²', `${fmt(P / A, 0)} W/m² over ${fmt(A, 2)} m²`),
      tile('Zones', String(zones), '', `${fmt(Pz, 0)} W, ${fmt(Iz, 2)} A each at ${st.V} V`),
      tile('Element per zone', fmt(len, 1), 'm', `${e.name} Ø${st.d} mm, ${fmt(Rz, 1)} Ω cold`),
      tile('Run spacing', fmt(pitch, 1), 'mm', 'serpentine pitch for even coverage'),
      tile('Hold power', fmt(hold / A, 0), 'W/m²', `${fmt(qF, 0)} bagged face + ${fmt(qB, 0)} insulated back`),
      tile('Tool mass', fmt(m, 1), 'kg', `${fmt(tool.cp)} J/kg·K`)), ...v,
      el('button', { class: 'chip', type: 'button', style: 'margin-top:10px', text: 'Open in Heating elements with wiring diagram →', onclick: () => {
        const h = Object.assign(store.get('el.heat', {}), { mat: last.mat, V: last.V, P: last.P, T: last.T, shape: 'round', d: last.d, n: last.n, area: +last.area.toFixed(3) });
        store.set('el.heat', h); store.set('view.electrical', 'heaters');
        document.querySelector('.modes [data-mode=electrical]').click(); if (window.CMS.reheat) window.CMS.reheat();
      } }));
  }
  bind('pr.blanket', st, I, render); render();
  return card('Heater blanket designer', 'tool heat-up and element layout',
    controls(field('Tool length (m)', I.L), field('Tool width (m)', I.W), field('Tool material', I.tool), field('Face thickness (mm)', I.tt), field('Tool temperature (°C)', I.T), field('Ambient (°C)', I.Ta),
      field('Heat-up time (min)', I.heat), field('Back insulation (mm)', I.ins, 'k = 0.04 W/m·K'), field('Supply (V)', I.V), field('Max current per zone (A)', I.Imax), field('Element alloy', I.elem), field('Wire Ø (mm)', I.d), field('Power margin (%)', I.margin)),
    out, note('Heat-up power = tool heat capacity × temperature rise ÷ heat-up time, plus half the steady loss. Losses: 10 W/m²·K from the bagged face, back face through the insulation. Laminate, frame and backing structure add mass: increase the face thickness or margin to allow for them. Element wire is assumed to run about 30 °C above the tool.'));
}

// =====================================================================
// Laminate: thickness, ply drops, consumables, spring-in
// =====================================================================
function plyProps(st) {
  if (st.ply === 'custom' || !PLIES.length) {
    const Wf = 1 - st.rc / 100, Vf = (Wf / st.rf) / (Wf / st.rf + (st.rc / 100) / st.rr);
    return { name: 'Custom ply', faw: st.faw, rc: st.rc, Vf, cpt: st.faw / st.rf / Vf / 1000, src: 'calculated' };
  }
  const p = PLIES.find(x => x.id === st.ply) || PLIES[0], rc = p.resinContent_wt_pct || 40, rf = p.reinforcement.fibreDensity_gcc || 1.78, rr = p.resinDensity_gcc || 1.2;
  const Wf = 1 - rc / 100, Vf = p.fibreVolume_pct?.value ? p.fibreVolume_pct.value / 100 : (Wf / rf) / (Wf / rf + (rc / 100) / rr);
  const cpt = p.curedPlyThickness_mm || p.reinforcement.faw_gsm / rf / Vf / 1000;
  return { name: `${p.supplier} ${p.resinSystem} ${p.reinforcement.fibre} ${p.reinforcement.form}`, faw: p.reinforcement.faw_gsm, rc, Vf, cpt, src: p.curedPlyThickness_mm ? 'data sheet' : 'calculated from FAW and Vf' };
}
function plySelector(st, render) {
  const s = sel(st.ply, [['custom', 'Custom (FAW, resin content)']]);
  const fill = () => { s.replaceChildren(...PLIES.map(p => U.opt(p.id, `${p.supplier} ${p.resinSystem} · ${p.reinforcement.fibre} ${p.reinforcement.form} ${p.reinforcement.faw_gsm} gsm`, p.id === st.ply)), U.opt('custom', 'Custom (FAW, resin content)', st.ply === 'custom')); };
  ready.then(() => { fill(); render(); });
  return s;
}
// Ply drop section on the tool: base plies, staggered dropped plies, cover plies draping over each ply end
function dropFig(n1, n2, k, cpt, ramp, stag, order = 'inner') {
  const W = 600, base = 186, xa = 30, xb = 570, ii = (...a) => U.ii(...a), BLUE = 'var(--series-1)', ORANGE = 'var(--series-2)', RESIN = '#e9c46a';
  const g = [sv('text', { x: xa, y: 18, fill: INK, 'font-size': 12, 'font-weight': 600, text: 'Ply drop-off section on the tool' })];
  const tool = [sv('rect', { x: xa, y: base, width: xb - xa, height: 12, fill: '#3a4556', stroke: '#6b7686' })];
  for (let x = xa + 6; x < xb; x += 10) tool.push(sv('line', { x1: x, y1: base + 12, x2: x + 8, y2: base, stroke: '#6b7686', 'stroke-width': 0.8 }));
  g.push(...tool, sv('text', { x: xb - 4, y: base + 26, 'text-anchor': 'end', fill: DIM, 'font-size': 10, text: 'tool face' }));
  if (!k) { g.push(sv('text', { x: W / 2, y: 110, 'text-anchor': 'middle', fill: DIM, 'font-size': 12, text: 'no plies dropped' })); return g; }
  const per = Math.ceil(k / 16), kd = Math.ceil(k / per), nb = n2 >= 2 ? Math.min(3, Math.floor(n2 / 2)) : 0, nc = n2 >= 1 ? Math.min(3, n2 - Math.floor(n2 / 2)) : 0;
  const N = nb + kd + nc, th = Math.min(11, 130 / N), xr0 = 110, xr1 = 490, sp = (xr1 - xr0) / kd, dr = Math.min(sp * 0.9, th * 4 + 8);
  // layer list from the tool up: end x (Infinity = continuous) and kind
  const L = [];
  for (let i = 0; i < nb; i++) L.push({ end: Infinity, c: BLUE });
  const seq = Array.from({ length: kd }, (_, j) => j); // which drawn layer (from the tool up) ends at drop station j
  if (order === 'outer') seq.reverse();
  if (order === 'mid') { const m = (kd - 1) / 2; seq.sort((a, b) => Math.abs(a - m) - Math.abs(b - m) || a - b); }
  const endOf = []; seq.forEach((layer, st) => { endOf[layer] = xr0 + (st + 0.5) * sp; });
  for (let j = 0; j < kd; j++) L.push({ end: endOf[j], c: ORANGE });
  for (let i = 0; i < nc; i++) L.push({ end: Infinity, c: BLUE });
  const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const below = (i, x) => L.slice(0, i).reduce((a, l) => a + th * (x <= l.end ? 1 : 1 - sm((x - l.end) / dr)), 0); // drape over each lower ply end
  const xs = []; for (let x = xa; x <= xb; x += 2) xs.push(x);
  L.forEach((l, i) => {
    const xe = Math.min(l.end, xb), pts = xs.filter(x => x <= xe).concat(xe < xb ? [xe] : []);
    const top = pts.map(x => `${x},${(base - below(i, x) - th).toFixed(1)}`), bot = pts.slice().reverse().map(x => `${x},${(base - below(i, x)).toFixed(1)}`);
    g.push(sv('polygon', { points: top.concat(bot).join(' '), fill: l.c, 'fill-opacity': 0.85, stroke: '#14181e', 'stroke-width': 0.6 }));
    if (l.end < xb) { const yb = base - below(i, l.end), yt = yb - th; // resin pocket ahead of the ply end
      g.push(sv('polygon', { points: `${l.end},${yt.toFixed(1)} ${(l.end + dr * 0.75).toFixed(1)},${(yb - 0.5).toFixed(1)} ${l.end},${(yb - 0.5).toFixed(1)}`, fill: RESIN, 'fill-opacity': 0.9 })); }
  });
  const surf = x => base - below(L.length, x);
  // labels and dimensions
  const hiOver = (x1, x2) => Math.min(...xs.filter(x => x >= x1 && x <= x2).map(surf));
  g.push(sv('text', { x: xa, y: surf(xa) - 8, fill: DIM, 'font-size': 11, text: `${n1} plies · ${fmt(n1 * cpt, 2)} mm` }), sv('text', { x: xb, y: hiOver(xb - 120, xb) - 8, 'text-anchor': 'end', fill: DIM, 'font-size': 11, text: `${n2} plies · ${fmt(n2 * cpt, 2)} mm` }));
  const dim = (x1, x2, y, t) => [sv('line', { x1, x2, y1: y, y2: y, stroke: DIM }), sv('line', { x1, x2: x1, y1: y - 4, y2: y + 4, stroke: DIM }), sv('line', { x1: x2, x2, y1: y - 4, y2: y + 4, stroke: DIM }),
    sv('text', { x: (x1 + x2) / 2, y: y + 14, 'text-anchor': 'middle', fill: INK, 'font-size': 10.5, text: t })];
  g.push(...dim(xr0, xr0 + kd * sp, base + 22, `ramp ${fmt(ramp, 0)} mm (taper 1:${fmt(ramp / (k * cpt), 0)})`));
  const jm = Math.max(0, Math.floor(kd / 2) - 1), x1 = xr0 + (jm + 0.5) * sp, x2 = x1 + sp, yd = hiOver(x1, x2) - 12, endY = x => { const i = L.findIndex(l => Math.abs(l.end - x) < 0.01); return base - below(i, x) - th / 2; };
  g.push(sv('line', { x1, x2: x1, y1: yd - 4, y2: endY(x1), stroke: DIM, 'stroke-dasharray': '2 2' }), sv('line', { x1: x2, x2, y1: yd - 4, y2: endY(x2), stroke: DIM, 'stroke-dasharray': '2 2' }),
    sv('line', { x1, x2, y1: yd, y2: yd, stroke: DIM }), sv('text', { x: x2 + 6, y: yd + 4, fill: INK, 'font-size': 10.5, text: per > 1 ? `stagger ${fmt(stag, 1)} mm per ply (${fmt(stag * per, 1)} per band)` : `stagger ${fmt(stag, 1)} mm` }));
  // legend
  const lg = [[BLUE, 'continuous ply'], [ORANGE, per > 1 ? `dropped plies (each band = ${per} plies)` : 'dropped ply'], [RESIN, 'resin pocket']]; let lx = xa;
  for (const [c, t] of lg) { g.push(sv('rect', { x: lx, y: 234, width: 14, height: 8, fill: c }), sv('text', { x: lx + 19, y: 242, fill: DIM, 'font-size': 10.5, text: t })); lx += 30 + t.length * 5.6; }
  const ex = (th / (per * cpt)) / ((xr1 - xr0) / ramp);
  g.push(sv('text', { x: xb, y: 18, 'text-anchor': 'end', fill: DIM, 'font-size': 10, text: `thickness × ${fmt(ex, ex < 10 ? 1 : 0)}` }));
  const pe = L[nb + seq[kd - 1]].end, pi = nb + seq[kd - 1]; // pocket marker on the last drop, cover marker over the thin side of the ramp
  g.push(ii(pe + dr * 0.35, base - below(pi, pe) - th / 2 + 14, 'pdpocket'), ii(Math.max(xr0 + 1.5 * sp, 180), hiOver(Math.max(xr0 + sp, 170), Math.max(xr0 + 2 * sp, 190)) - 16, 'pdcover'), ii(xr0 + kd * sp + 18, base + 22, 'pdtaper'));
  return g;
}

function thicknessCard() {
  const st = state('pr.lam', { ply: '', faw: 200, rc: 40, rf: 1.78, rr: 1.2, target: 4, t1: 4, t2: 2, ratio: 20, minStag: 6, order: 'mid' });
  const I = { ply: null, faw: num(st.faw), rc: num(st.rc), rf: num(st.rf), rr: num(st.rr), target: num(st.target, { min: 0.05 }), t1: num(st.t1, { min: 0.05 }), t2: num(st.t2, { min: 0 }), ratio: num(st.ratio, { min: 2 }), minStag: num(st.minStag, { min: 0 }), order: sel(st.order, [['mid', 'Spread from the middle'], ['inner', 'Tool side first'], ['outer', 'Bag side first']]) };
  const out = el('div'), custom = controls(field('FAW (g/m²)', I.faw), field('Resin content (wt%)', I.rc), field('Fibre density (g/cm³)', I.rf), field('Resin density (g/cm³)', I.rr));
  const drop = el('div'), svg = sv('svg', { role: 'img', 'aria-label': 'Ply drop section', viewBox: '0 0 600 252' });
  function render() {
    if (!st.ply && PLIES.length) st.ply = PLIES[0].id;
    custom.hidden = st.ply !== 'custom';
    const p = plyProps(st), n = Math.max(1, Math.round(st.target / p.cpt)), h = n * p.cpt, mass = n * p.faw / (1 - p.rc / 100) / 1000;
    out.replaceChildren(tiles(tile('Cured ply thickness', fmt(p.cpt, 3), 'mm', p.src), tile('Plies for target', String(n), '', `${fmt(h, 2)} mm (${fmt((h / st.target - 1) * 100, 1)}%)`),
      tile('Fibre volume', fmt(p.Vf * 100, 1), '%', `${p.rc}% resin by weight`), tile('Laminate areal mass', fmt(mass, 2), 'kg/m²', 'prepreg as supplied, no bleed'),
      tile('Plies ±1', `${fmt((n - 1) * p.cpt, 2)} / ${fmt((n + 1) * p.cpt, 2)}`, 'mm', 'thickness one ply either side')));
    // ply drops: stagger = ply thickness × taper ratio, so the two are set together
    const n1 = Math.round(st.t1 / p.cpt), n2 = Math.round(st.t2 / p.cpt), k = Math.max(0, n1 - n2), ramp = k * p.cpt * st.ratio, stag = k ? ramp / k : 0, minS = Math.max(st.minStag, 10 * p.cpt), rNeed = minS / p.cpt;
    drop.replaceChildren(tiles(tile('Plies dropped', String(k), '', `${n1} → ${n2} plies`), tile('Ramp length', fmt(ramp, 1), 'mm', `${fmt(k * p.cpt, 2)} mm drop at 1:${st.ratio}`),
      tile('Drop stagger', fmt(stag, 1), 'mm', `ply ${fmt(p.cpt, 3)} mm × ${st.ratio}`), tile('Taper for the stagger', `1:${fmt(Math.ceil(rNeed), 0)}`, '', `gives ${fmt(minS, 1)} mm between drops`)),
      !k ? note('Thin end is not thinner than the thick end: no plies to drop.')
        : stag < minS ? verdict(`Drops ${fmt(stag, 1)} mm apart, under the ${fmt(minS, 1)} mm minimum. Use a taper of 1:${fmt(Math.ceil(rNeed), 0)} or flatter: the ramp becomes ${fmt(Math.ceil(rNeed) * k * p.cpt, 0)} mm.`, 'bad')
        : verdict(`Drops ${fmt(stag, 1)} mm apart meet the guideline.`, 'good'),
      k && st.ratio < 10 ? verdict(`1:${st.ratio} is steeper than 1:10: the plies over the drops kink and the resin pockets grow, which starts delamination.`, 'warn') : null,
      k && n2 < 2 ? verdict('Fewer than two plies at the thin end: keep at least one continuous ply on each face over the drops.', 'warn') : null);
    svg.replaceChildren(...dropFig(n1, n2, k, p.cpt, ramp, stag, st.order));
  }
  I.ply = plySelector(st, render);
  bind('pr.lam', st, I, render); render();
  return card('Laminate thickness and ply drops', 'cured ply thickness from the prepreg',
    controls(field('Prepreg', I.ply), field('Target thickness (mm)', I.target)), custom, out,
    el('h3', { class: 'th-sub', text: 'Ply drop-off' }), controls(field('Thick end (mm)', I.t1), field('Thin end (mm)', I.t2), field('Taper 1 : n', I.ratio, 'run ÷ rise; 20 typical, 10 steepest'), field('Minimum stagger (mm)', I.minStag), field('Drop order', I.order, 'which ply ends first')),
    drop, el('div', { class: 'chart-wrap', style: 'margin-top:10px' }, svg),
    note('Cured ply thickness = FAW ÷ (fibre density × Vf), or the data-sheet value where given. Drop-off guidelines vary by company: common practice is a taper of 1:20 (not steeper than 1:10) and a stagger of at least 10 dropped-ply thicknesses. With evenly spaced drops the stagger is simply ply thickness × taper ratio. Drop plies inside the laminate with continuous plies over them, so each ply end is covered and the plies above drape over it, leaving only a small resin pocket; drop one ply per station and spread them through the thickness.'));
}

function consumablesCard() {
  const st = state('pr.cons', { L: 1, W: 0.6, n: 8, roll: 1000, nest: 75, margin: 150, pleat: 30, pp: 45, ppeel: 4, prel: 3, pbr: 2.5, pbag: 2, ptape: 0.6, ply: '' });
  const I = { L: num(st.L, { min: 0.01 }), W: num(st.W, { min: 0.01 }), n: num(st.n, { min: 1, step: 1 }), roll: num(st.roll, { min: 100 }), nest: num(st.nest, { min: 10, max: 100 }), margin: num(st.margin, { min: 0 }), pleat: num(st.pleat, { min: 0 }),
    pp: num(st.pp, { min: 0 }), ppeel: num(st.ppeel, { min: 0 }), prel: num(st.prel, { min: 0 }), pbr: num(st.pbr, { min: 0 }), pbag: num(st.pbag, { min: 0 }), ptape: num(st.ptape, { min: 0 }), ply: null };
  const out = el('div');
  function render() {
    if (!st.ply && PLIES.length) st.ply = PLIES[0].id;
    const p = plyProps(Object.assign({ faw: 200, rc: 40, rf: 1.78, rr: 1.2 }, st));
    const A = st.L * st.W, m = st.margin / 1000, pre = A * st.n / (st.nest / 100), linear = pre / (st.roll / 1000);
    const peel = (st.L + 0.05) * (st.W + 0.05), rel = (st.L + 0.1) * (st.W + 0.1), br = (st.L + 2 * m) * (st.W + 2 * m), bag = (st.L + 2 * m + 0.1) * (st.W + 2 * m + 0.1) * (1 + st.pleat / 100), tape = 2 * (st.L + st.W + 4 * m + 0.2) * 1.1;
    const rows = [['Prepreg', pre, 'm²', st.pp, `${fmt(linear, 1)} m of ${st.roll} mm roll · ${fmt(pre * p.faw / (1 - p.rc / 100) / 1000, 2)} kg`], ['Peel ply', peel, 'm²', st.ppeel, ''], ['Release film', rel, 'm²', st.prel, ''],
      ['Breather', br, 'm²', st.pbr, `${st.margin} mm past the part`], ['Bagging film', bag, 'm²', st.pbag, `+${st.pleat}% for pleats`], ['Sealant tape', tape, 'm', st.ptape, 'perimeter + 10%']];
    const total = rows.reduce((s, r) => s + r[1] * r[3], 0);
    out.replaceChildren(el('div', { class: 'table-wrap' }, el('table', { class: 'data' }, el('thead', {}, el('tr', {}, ['Item', 'Quantity', 'Cost', 'Notes'].map(h => el('th', { text: h })))),
      el('tbody', {}, rows.map(([n, q, u, c, d]) => el('tr', {}, el('td', { text: n }), el('td', { class: 'num', text: `${fmt(q, 2)} ${u}` }), el('td', { class: 'num', text: fmt(q * c, 2) }), el('td', { class: 'cond', text: d })))),
      el('tfoot', {}, el('tr', {}, el('th', { text: 'Total' }), el('td', {}), el('td', { class: 'num best', text: fmt(total, 2) }), el('td', { class: 'cond', text: `${fmt(total / A, 2)} per m² of part` }))))));
  }
  I.ply = plySelector(st, render);
  bind('pr.cons', st, I, render); render();
  return card('Materials and consumables', 'for one vacuum-bagged part',
    controls(field('Part length (m)', I.L), field('Part width (m)', I.W), field('Plies', I.n), field('Prepreg', I.ply), field('Roll width (mm)', I.roll), field('Nesting efficiency (%)', I.nest, '70–85% typical'), field('Bag margin (mm)', I.margin), field('Pleat allowance (%)', I.pleat)),
    el('details', { class: 'th-press' }, el('summary', { text: 'Prices (per m² or per m)' }), controls(field('Prepreg', I.pp), field('Peel ply', I.ppeel), field('Release film', I.prel), field('Breather', I.pbr), field('Bagging film', I.pbag), field('Sealant tape (per m)', I.ptape))),
    out);
}

function springCard() {
  const st = state('pr.spring', { theta: 90, al: 3, at: 32, phi: 0.6, Tc: 120, Tr: 20, flange: 100, useLayup: false });
  const I = { theta: num(st.theta, { min: 1, max: 179 }), al: num(st.al), at: num(st.at), phi: num(st.phi, { min: 0 }), Tc: num(st.Tc), Tr: num(st.Tr), flange: num(st.flange, { min: 1 }), useLayup: el('input', { type: 'checkbox', checked: st.useLayup ? true : null }) };
  const out = el('div'), svg = sv('svg', { role: 'img', 'aria-label': 'Spring-in sketch', viewBox: '0 0 600 175' });
  function render() {
    let al = st.al, src = 'entered';
    if (st.useLayup) { const L = window.CMS.laminate(); if (L) { al = (L.ax + L.ay) / 2; src = L.label; I.al.value = fmt(al, 2); } }
    const th = st.theta * Math.PI / 180, dTh = th * ((st.at - al) * 1e-6 * (st.Tc - st.Tr) + st.phi / 100), deg = dTh * 180 / Math.PI;
    const thermal = th * (st.at - al) * 1e-6 * (st.Tc - st.Tr) * 180 / Math.PI;
    out.replaceChildren(tiles(tile('Spring-in', fmt(deg, 2), '°', `${fmt(thermal, 2)}° thermal + ${fmt(deg - thermal, 2)}° cure shrinkage`), tile('Tool angle', fmt(st.theta + deg, 2), '°', `opens the ${st.theta}° corner to compensate`),
      tile('Flange tip movement', fmt(st.flange * Math.tan(dTh), 2), 'mm', `on a ${st.flange} mm flange`), tile('In-plane CTE used', fmt(al, 2), 'µm/m·K', src)));
    // sketch: L section, nominal dashed and sprung solid (angle change exaggerated ×10)
    const ox = 230, oy = 150, Lf = 120, ex = 10, a0 = th, a1 = th - dTh * ex;
    const pt = a => [ox + Lf * Math.cos(a), oy - Lf * Math.sin(a)];
    const [nx, ny] = pt(a0), [sx, sy] = pt(a1);
    svg.replaceChildren(sv('polyline', { points: `${ox + 220},${oy} ${ox},${oy} ${nx},${ny}`, fill: 'none', stroke: DIM, 'stroke-width': 2, 'stroke-dasharray': '6 4' }),
      // cooling from cure: the part leaves the tool shape and springs in, cycle after cycle
      window.CMS.mo.anim(sv('polyline', { points: `${ox + 220},${oy} ${ox},${oy} ${sx},${sy}`, fill: 'none', stroke: 'var(--series-1)', 'stroke-width': 4, 'stroke-linejoin': 'round' }), 'points', [`${ox + 220},${oy} ${ox},${oy} ${nx},${ny}`, `${ox + 220},${oy} ${ox},${oy} ${sx},${sy}`, `${ox + 220},${oy} ${ox},${oy} ${sx},${sy}`, `${ox + 220},${oy} ${ox},${oy} ${nx},${ny}`], 5, { kt: '0;0.4;0.85;1', mode: 'spline' }),
      sv('text', { x: nx - 10, y: ny + 4, 'text-anchor': 'end', fill: DIM, 'font-size': 11, text: `tool ${st.theta}°` }), sv('text', { x: sx + 10, y: sy + 4, fill: INK, 'font-size': 11, text: `part ${fmt(st.theta - deg, 2)}°` }),
      sv('text', { x: 590, y: 168, 'text-anchor': 'end', fill: DIM, 'font-size': 10, text: 'angle change drawn ×10' }));
  }
  bind('pr.spring', st, I, render); render();
  return card('Spring-in of a corner', 'angle change after cure',
    controls(field('Corner angle (°)', I.theta, 'enclosed angle as moulded'), field('In-plane CTE (µm/m·K)', I.al), field('Through-thickness CTE (µm/m·K)', I.at, 'carbon/epoxy ≈ 30–35'), field('Through-thickness cure shrinkage (%)', I.phi, 'estimate, 0.3–1%'),
      field('Cure temperature (°C)', I.Tc), field('Room temperature (°C)', I.Tr), field('Flange length (mm)', I.flange)),
    el('label', { class: 'toggle' }, I.useLayup, ' Use the Ply builder layup for in-plane CTE'), out, el('div', { class: 'chart-wrap', style: 'margin-top:10px' }, svg),
    note('Δθ = θ × [(α_through − α_in-plane)·ΔT + (shrinkage_through − shrinkage_in-plane)] (Radford). Tool–part interaction, corner radius and thickness gradients add to this: measured spring-in on carbon/epoxy is often 0.5–2°. Calibrate against a trial part before cutting a production tool.'));
}

// =====================================================================
// Adhesive mix calculator and pot-life timer
// =====================================================================
const twoPart = a => a.mix || /2-part|two-part/i.test(a.form || '');
function ratioOf(a) { // imported entries carry {basis, a, b}; library entries only "2-part 2:1" in their form (cartridge ratio, by volume)
  if (a.mix) return a.mix;
  const m = /(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)/.exec(a.form || ''); if (!m) return null;
  return { basis: /weight|wt/i.test(a.form) ? 'w' : 'v', a: +m[1], b: +m[2], rhoA: null, rhoB: null, assumed: !/weight|volume/i.test(a.form) };
}
function mixCard() {
  const st = state('pr.mix', { adh: '', basis: 'v', ra: 2, rb: 1, da: 1.15, db: 1.1, how: 'mass', total: 50, area: 20, gl: 0.2, waste: 30, wl: 30, T: 23 });
  const I = { adh: el('select', {}), basis: sel(st.basis, [['v', 'by volume'], ['w', 'by weight']]), ra: num(st.ra, { min: 0 }), rb: num(st.rb, { min: 0 }), da: num(st.da, { min: 0.5 }), db: num(st.db, { min: 0.5 }),
    how: sel(st.how, [['mass', 'Total mass (g)'], ['area', 'Bond area × glue line']]), total: num(st.total, { min: 0 }), area: num(st.area, { min: 0 }), gl: num(st.gl, { min: 0 }), waste: num(st.waste, { min: 0 }), wl: num(st.wl, { min: 0 }), T: num(st.T) };
  const out = el('div'), timerBox = el('div', { class: 'mx-timer' }), src = el('div');
  const fTotal = field('Total mixed (g)', I.total), fArea = field('Bond area (cm²)', I.area), fGl = field('Glue line (mm)', I.gl, '0.1–0.3 typical'), fWaste = field('Extra for nozzle, squeeze-out, cup (%)', I.waste);
  const list = () => (window.CMS.materials?.adhesives() || []).filter(a => a.status === 'collected' && twoPart(a));
  function fillAdh() {
    const L = list(); I.adh.replaceChildren(el('option', { value: '', text: 'Type my own ratio' }), ...L.map(a => el('option', { value: a.id, text: `${a.imported ? '★ ' : ''}${a.brand} ${a.series} ${a.product}`.replace(/\s+/g, ' '), selected: a.id === st.adh ? true : null })));
  }
  function pickAdh() { // copy the adhesive's ratio, densities and work life into the inputs
    const a = list().find(x => x.id === I.adh.value); st.adh = I.adh.value; if (!a) { store.set('pr.mix', st); render(); return; }
    const r = ratioOf(a); if (r) { Object.assign(st, { basis: r.basis, ra: r.a, rb: r.b }); if (r.rhoA) st.da = r.rhoA; if (r.rhoB) st.db = r.rhoB; }
    const wl = a.properties?.workLife_min; if (wl && !wl.estimate) st.wl = wl.value;
    for (const k of ['basis', 'ra', 'rb', 'da', 'db', 'wl']) I[k].value = st[k];
    store.set('pr.mix', st); render();
  }
  I.adh.addEventListener('change', pickAdh);
  function render() {
    fTotal.hidden = st.how !== 'mass'; fArea.hidden = fGl.hidden = fWaste.hidden = st.how !== 'area';
    const a = list().find(x => x.id === st.adh), r = a ? ratioOf(a) : null;
    src.replaceChildren(a ? note(`${a.brand} ${a.series} ${a.product}: ${r ? `${r.a}:${r.b} ${r.basis === 'w' ? 'by weight' : 'by volume'}${r.assumed ? ' (cartridge ratio, taken as by volume: check the data sheet)' : ''}` : 'no ratio in the library, type it'}${a.imported ? ' · from your imported data sheet' : ''}. Densities ${r?.rhoA ? 'from the sheet' : 'typical: replace with the sheet values'}.`) : null);
    const da = +st.da || 1, db = +st.db || 1, ra = +st.ra, rb = +st.rb;
    if (!(ra > 0 && rb > 0)) { out.replaceChildren(verdict('Enter both parts of the ratio.', 'bad')); return; }
    // mass fractions
    const wa = st.basis === 'w' ? ra : ra * da, wb = st.basis === 'w' ? rb : rb * db, fa = wa / (wa + wb), fb = 1 - fa;
    const rhoMix = 1 / (fa / da + fb / db);
    const total = st.how === 'mass' ? +st.total : (+st.area * (+st.gl / 10)) * rhoMix * (1 + (+st.waste) / 100);
    const ga = total * fa, gb = total * fb, va = ga / da, vb = gb / db;
    const other = st.basis === 'w' ? `${fmt(va / Math.min(va, vb), 2)} : ${fmt(vb / Math.min(va, vb), 2)} by volume` : `${fmt(ga / Math.min(ga, gb), 2)} : ${fmt(gb / Math.min(ga, gb), 2)} by weight`;
    out.replaceChildren(tiles(tile('Part A', fmt(ga, ga < 10 ? 2 : 1), 'g', `${fmt(va, va < 10 ? 2 : 1)} ml`), tile('Part B', fmt(gb, gb < 10 ? 2 : 1), 'g', `${fmt(vb, vb < 10 ? 2 : 1)} ml`),
      tile('Total mixed', fmt(total, total < 10 ? 2 : 1), 'g', `${fmt(va + vb, 1)} ml · ${fmt(rhoMix, 2)} g/cm³`), tile('Same ratio', other.split(' by ')[0], '', 'by ' + other.split(' by ')[1])),
      st.how === 'area' ? note(`Bond ${fmt(+st.area, 1)} cm² × ${fmt(+st.gl, 2)} mm = ${fmt(+st.area * st.gl / 10, 2)} cm³ of glue, plus ${fmt(+st.waste, 0)}% extra.`) : null,
      total > 100 ? verdict(`${fmt(total, 0)} g in one pot: big masses heat themselves (exotherm) and gel well before the data-sheet work life, which is usually quoted for 100 g or less. Mix smaller batches or spread it out in a tray.`, 'bad') : null);
    timer.update();
  }
  // pot-life timer: rule of thumb, reaction rate doubles every 10 °C (work life halves)
  const timer = (() => {
    let tick = null;
    const bar = el('div', { class: 'mx-bar' }, el('i')), clock = el('div', { class: 'mx-clock' }), msg = el('div', { class: 'hint' });
    const go = el('button', { class: 'ghost sy-btn', type: 'button', text: 'Start pot-life timer', onclick: () => { const t = store.get('pr.mixTimer'); store.set('pr.mixTimer', t ? null : { start: Date.now(), dur: life() * 60000 }); update(); } });
    timerBox.append(el('div', { class: 'mx-row' }, go, clock), bar, msg);
    const life = () => (+st.wl || 0) * 2 ** ((23 - (+st.T || 23)) / 10);
    function update() {
      const t = store.get('pr.mixTimer'), L = life();
      clearInterval(tick); tick = null;
      if (!t) { go.textContent = 'Start pot-life timer'; clock.textContent = L ? `${fmt(L, L < 10 ? 1 : 0)} min at ${fmt(+st.T, 0)} °C` : ''; bar.firstChild.style.width = '0%'; bar.className = 'mx-bar'; msg.textContent = `Data-sheet work life ${fmt(+st.wl, 0)} min (usually at 23–25 °C, 100 g). Each 10 °C warmer roughly halves it.`; return; }
      go.textContent = 'Stop timer';
      const left = t.start + t.dur - Date.now(), f = Math.min(1, Math.max(0, 1 - left / t.dur));
      bar.firstChild.style.width = `${f * 100}%`; bar.className = 'mx-bar' + (f >= 1 ? ' over' : f > 0.75 ? ' late' : '');
      if (left <= 0) { clock.textContent = 'Pot life over'; msg.textContent = 'Do not apply this batch: it has started to gel and will not wet the surface properly. Mix a fresh one.'; if (!t.buzzed) { navigator.vibrate?.([300, 150, 300]); store.set('pr.mixTimer', { ...t, buzzed: true }); } return; }
      const m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
      clock.textContent = `${m}:${String(s).padStart(2, '0')} left`; msg.textContent = f > 0.75 ? 'Last quarter: finish applying and close the joint now.' : `Mixed at ${new Date(t.start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.`;
      tick = setInterval(() => { if (!timerBox.isConnected) { clearInterval(tick); return; } update(); }, 1000);
    }
    return { update };
  })();
  bind('pr.mix', st, { basis: I.basis, ra: I.ra, rb: I.rb, da: I.da, db: I.db, how: I.how, total: I.total, area: I.area, gl: I.gl, waste: I.waste, wl: I.wl, T: I.T }, render);
  fillAdh(); document.addEventListener('cms:materials', () => { fillAdh(); render(); });
  render();
  return card('Adhesive mix', 'part A and B amounts, pot-life timer',
    controls(field('Adhesive', I.adh, '★ = imported from your data sheet')), src,
    controls(field('Ratio', I.basis), field('Part A', I.ra), field('Part B', I.rb), field('Density A (g/cm³)', I.da), field('Density B (g/cm³)', I.db)),
    controls(field('Amount', I.how), fTotal, fArea, fGl, fWaste), out,
    el('h3', { class: 'sy-sub', text: 'Pot life' }), controls(field('Work life on the sheet (min)', I.wl), field('Room / part temperature (°C)', I.T)), timerBox,
    note('Weigh both parts on scales for anything under about 20 g: cartridges and pumps are only accurate once the first bead is purged. Work life is a rule-of-thumb estimate (rate doubles per 10 °C); the data sheet and your batch size decide.'));
}

function processView(root) {
  root.replaceChildren(el('div', { class: 'tk-grid' }, el('div', { class: 'tk-col' }, cureCard()), el('div', { class: 'tk-col' }, mixCard(), blanketCard())));
}
function laminateView(root) {
  root.replaceChildren(el('div', { class: 'tk-grid' }, el('div', { class: 'tk-col' }, thicknessCard(), springCard()), el('div', { class: 'tk-col' }, consumablesCard())));
}
processView($('#view-process'));
laminateView($('#view-laminate'));
})();
